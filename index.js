require("dotenv").config()

const express = require("express")
const { createAgent, initChatModel, HumanMessage, providerStrategy, tool } = require("langchain")
const { SqliteSaver } = require("@langchain/langgraph-checkpoint-sqlite")
const z = require("zod")
const { tavily } = require("@tavily/core");
const { RecursiveCharacterTextSplitter } = require("@langchain/textsplitters");
const { GoogleGenerativeAIEmbeddings } = require("@langchain/google-genai");
const { MemoryVectorStore } = require("@langchain/classic/vectorstores/memory");
const lancedb = require("@lancedb/lancedb")
const { PDFLoader } = require("@langchain/community/document_loaders/fs/pdf")
// const { it } = require("zod/locales")

const PDF_LOADER = "./Italy_France_Spain_Cookbook.pdf"
const DB_FOLDER = "./lancedb"
const TABLE_NAME = "food_ingrediens"


async function buildVectorDB() {
    const embeddings = new GoogleGenerativeAIEmbeddings({
        model: "gemini-embedding-2"
    });

    const db = await lancedb.connect(DB_FOLDER)
    const tables = await db.tableNames()
    if (tables.includes(TABLE_NAME)) {
        const table = await db.openTable(TABLE_NAME)
        return { db, table, embeddings }
    }



    const mypdf = new PDFLoader(PDF_LOADER)
    const rawData = await mypdf.load()

    const splitter = new RecursiveCharacterTextSplitter({ chunkSize: 400, chunkOverlap: 50 })
    const chunks = (await splitter.splitDocuments(rawData)).filter((d) => d.pageContent.trim())

    const vectors = await embeddings.embedDocuments(chunks.map((d) => d.pageContent))
    // vectors[0]
    // chunks[0]

    // ["ahmed","mohamed","ali"]
    const rows = chunks.map((d,i)=>({
        text:d.pageContent,
        page:d.metadata?.loc?.pageNumber ?? 0,
        vector:vectors[i]
    })).filter((row)=>Array.isArray(row.vector) && row.vector.length>0)

    const table = await db.createTable(TABLE_NAME,rows)

    return { db, table, embeddings }

    // const content = `
    // pizza ingredients: flour, water, yeast, salt, sugar, olive oil, tomato sauce, mozzarella cheese, toppings (pepperoni, mushrooms, bell peppers, onions, etc.),
    // how to make pizza: 1. Prepare the dough by mixing flour, water, yeast, salt, sugar, and olive oil. Knead the dough until smooth and let it rise for about an hour. 2. Preheat the oven to 475°F (245°C). 3. Roll out the dough on a floured surface to your desired thickness. 4. Spread tomato sauce evenly over the dough, leaving a small border around the edges. 5. Sprinkle mozzarella cheese over the sauce and add your favorite toppings. 6. Bake in the preheated oven for 12-15 minutes or until the crust is golden brown and the cheese is bubbly. 7. Remove from the oven, let it cool for a few minutes, slice, and serve.,
    // pasta ingredients: pasta (spaghetti, penne, etc.), water, salt, olive oil, sauce (marinara, Alfredo, pesto, etc.), optional toppings (grated cheese, herbs, vegetables, meat),
    // how to make pasta: 1. Bring a large pot of water to a boil and add salt. 2. Add the pasta to the boiling water and cook according to the package instructions until al dente. 3. Drain the pasta and return it to the pot. 4. Drizzle with olive oil and toss to prevent sticking. 5. Heat your chosen sauce in a separate pan and pour it over the cooked pasta. 6. Toss the pasta with the sauce until well coated. 7. Serve hot, garnished with optional toppings like grated cheese or fresh herbs.
    // waiting time for pizza: 1 hour for dough to rise, 12-15 minutes for baking
    // waiting time for pasta: 10-12 minutes for boiling, 5 minutes for sauce preparation
    // `
    // // chroma

    // const splitter = new RecursiveCharacterTextSplitter({ chunkSize: 400, chunkOverlap: 50 })
    // const texts = await splitter.createDocuments([content],[{source:"food_ingredients"}])

    // const vectorStore = await MemoryVectorStore.fromDocuments(texts,embeddings);

    // return vectorStore
}





const tvly = tavily({ apiKey: process.env.TAVILY_API_KEY });
// const response = await tvly.search("Who is Leo Messi?");

// console.log(response);
const app = express()

app.use(express.json())

// human-> ai -> tool-> ai -> result
// RAG = Retrieval Augemted generation
// doc => data => model (ai)=> result
// fine-tuning


// indexing : load docoument => split to chunks => convert embeddings (numric)=> store at vector database
// retreival & generated: user ask prompt => embeddings=> search vector db => get data and prompt send it to llm model

const searchRestaurant = tool(
    async ({ query, city }) => {
        const search = `${query} restaurant in this ${city}`
        const response = await tvly.search(search, {
            maxResults: 3,
            includeAnswer: true
        })

        return JSON.stringify(
            {
                answer: response.answer,
                results: response.results.map((item) => ({
                    url: item.url,
                    title: item.title,
                    content: item.content
                }))
            }
        )
    }
    , {
        name: "search_restaurant",
        description: "find restaurant information based on query and city",
        schema: z.object({
            query: z.string().describe("query for restaurant search"),
            city: z.string().describe("city to search restaurant")
        })
    }
)


const checkpoint = SqliteSaver.fromConnString("./mydata.db")

// const outputFormat = z.object({
//     name: z.string().describe("name of restaurant"),
//     address: z.string().describe("address of restaurant"),
//     rating: z.number().describe("rating of restaurant"),
//     comments: z.string().describe("comments about restaurant")
// })

async function startLLM() {
    const {table,embeddings} = await buildVectorDB()

    const ItlyFranceSpainCookbookSearch = tool(
        async ({ query }) => {
            const prompt=  await embeddings.embedQuery(query)
            const data = await table.vectorSearch(prompt).limit(3).toArray()

            return JSON.stringify(
                data.map((item)=>(
                    {
                        text:item.text,
                        page:item.page
                    }
                ))
            )

            // const data = await vector.similaritySearch(query, 3)

            // return JSON.stringify(
            //     data.map((item) => ({
            //         content: item.pageContent,
            //         source: item.metadata?.source
            //     }))
            // )
        }
        , {
            name: "itly_france_spain_cookbook_search",
            description: "search for food ingredients in Italy, France, and Spain cookbook",
            schema: z.object({
                query: z.string().describe("query for food ingredients search")
            })
        }
    )

    const llm = await initChatModel("google:gemini-3.5-flash-lite", {
        temperature: 0.7,
        maxTokens: 1000,
        maxRetries: 3,
        timeout: 60
    })


    const agent = createAgent({
        model: "google:gemini-3.5-flash-lite",
        checkpointer: checkpoint,
        tools: [searchRestaurant, ItlyFranceSpainCookbookSearch]
    })
    // responseFormat:providerStrategy(outputFormat)


    app.get("/", (req, res) => {
        res.send("root test")
    })

    app.post("/agent", async (req, res) => {

        const prompt = req.body.prompt || "error"

        try {
            const response = await agent.invoke({
                messages: [
                    new HumanMessage({ content: prompt })
                ]
            }, {
                configurable: {
                    "thread_id": "4"
                }
            }
            )

            res.json(response)
        } catch (e) {
            console.error(e)
        }

    })

    app.listen(8000, () => {
        console.log("server is running at port 8000")
    })
}

startLLM()