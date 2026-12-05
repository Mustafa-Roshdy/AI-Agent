require("dotenv").config()
const z = require("zod")
const multer = require("multer")
const express = require("express")
const { createAgent, initChatModel, HumanMessage, providerStrategy, tool } = require("langchain")
const {
    summarizationMiddleware,
    modelCallLimitMiddleware,
    toolCallLimitMiddleware,
    toolRetryMiddleware,
    modelFallbackMiddleware, } = require("langchain")
// const {MemorySaver} = require("@langchain/langgraph")
const { SqliteSaver } = require("@langchain/langgraph-checkpoint-sqlite")
const { tavily } = require("@tavily/core");

const app = express()

app.use(express.json())


const tvly = tavily({ apiKey: `${process.env.TAVILY_API_KEY}` });

app.post("/tavily", async (req, res) => {

    const response = await tvly.search("pizza restaurant in cairo egypt and give longitude and latitude");
    res.json(response)
})

const findRestaurantLocation = tool(
    async ({ query, city }) => {
        const searchData = `get ${query} restaurant in address of ${city} and give longitude and latitude`
        const response = await tvly.search(searchData, {
            maxResults: 5,
            includeAnswer: true
        })

        return JSON.stringify({
            answer: response.answer,
            results: response.results.map((r) => ({
                title: r.title,
                url: r.url,
                content: r.content
            }))
        })
    },
    {
        name: "search_restaurant_location",
        description: "Search for restaurant locations based on a query and city, returning the results in JSON format.",
        schema: z.object({
            query: z.string().describe("name of the restaurant or type of cuisine to search for"),
            city: z.string().describe("city that user provides to search for restaurant locations"),
        }),
    }
)


// "{\n  \"name\": \"Mushroom and Truffle Oil White Pizza\",\n
//   \"address\": \"Not applicable\",\n 
//    \"ingredients\": [\n    \"Pizza dough\",\n    \"Ricotta cheese\",\n    \"Mozzarella cheese\",\n    \"Mixed mushrooms (cremini, shiitake, or button, sliced)\",\n    \"Garlic (minced)\",\n    \"Fresh thyme\",\n    \"Truffle oil\",\n    \"Parmesan cheese\",\n    \"Olive oil\",\n    \"Salt and black pepper\"\n  ],\n  
//    \"steps\": [\n    \"Preheat your oven to 475°F (245°C).\",\n    \"In a skillet, heat a tablespoon of olive oil over medium heat and sauté the sliced mushrooms and minced garlic until tender and browned. Season with salt, pepper, and fresh thyme.\",\n    \"Roll out the pizza dough on a floured surface and transfer it to a baking sheet or pizza stone.\",\n    \"In a small bowl, mix the ricotta cheese with a pinch of salt and pepper, then spread it evenly over the dough as the white sauce base.\",\n    \"Top the ricotta layer with shredded mozzarella cheese.\",\n    \"Distribute the sautéed mushrooms evenly across the pizza.\",\n    \"Sprinkle freshly grated Parmesan cheese over the top.\",\n    \"Bake in the preheated oven for 12 to 15 minutes until the crust is golden and the cheese is bubbly.\",\n    \"Remove from the oven and immediately drizzle with truffle oil before slicing and serving.\"\n  ],\n 
//     \"other_relevant_information\": \"This gourmet white pizza replaces traditional tomato sauce with a rich ricotta base and elevates the earthy flavor of mushrooms with a finishing drizzle of aromatic truffle oil.\"\n}"
const outputFormat = z.object({
    name: z.string().describe("name of the dish"),
    address: z.string().describe("address of the restaurant"),
    ingredients: z.array(z.string()).describe("list of ingredients"),
    steps: z.array(z.string()).describe("step by step instructions"),
    restaurant: z.array(z.object({
        name: z.string().describe("name of the restaurant"),
        address: z.string().describe("address of the restaurant"),
        latitude: z.number().nullable().describe("latitude of the restaurant location"),
        longitude: z.number().nullable().describe("longitude of the restaurant location")
    })).optional().nullable().describe("list of restaurants with their details"),
    other_relevant_information: z.string().optional().describe("any other relevant information")
})



const checkpointer = SqliteSaver.fromConnString("./mydata.db")

const systemPrompt = `
you are a cooker chief, you will answer questions about cooking and recipes.
if the user asks you to give locations of restaurants, you will give the location in a list format with name and address.
if the user asks you to give a recipe, you will give the recipe as follows format with:
 name, address, ingredients, steps and other relevant information.
`

async function startServer() {
    const llm = await initChatModel("google:gemini-3.5-flash-lite", {
        temperature: 0.7,
        maxTokens: 1000,
        maxRetries: 3,
        timeout: 60
    })



    const agent = createAgent(
        {
            model: llm,
            checkpointer: checkpointer,
            systemPrompt: systemPrompt,
            responseFormat: providerStrategy(outputFormat),
            tools: [findRestaurantLocation],
            middleware: [
                toolCallLimitMiddleware({
                    toolName: "search_restaurant_location",
                    runLimit: 2,
                    exitBehavior: "continue"
                }),
                modelCallLimitMiddleware({
                    runLimit: 5,
                    exitBehavior: "end"
                }),
                summarizationMiddleware({
                    model: llm,
                    trigger: { tokens: 2000 },
                    keep: { messages: 3 }
                }),
                toolRetryMiddleware({
                    maxRetries: 2,
                    backoffFactor: 2.0,
                    initialDelayMs: 500
                }),
                modelFallbackMiddleware("google:gemini-3.1-flash-lite")
            ]
        })


    app.get("/", (req, res) => {
        res.send("Root test")
    })

    app.post("/agent", async (req, res) => {

        const input = req.body.input || "error"


        const response = await agent.invoke({
            messages: [
                new HumanMessage({
                    content: input
                })
            ]
        },
            {
                configurable: {
                    "thread_id": "11"
                }
            }

        )
        // const output = response.messages[response.messages.length-1]
        // console.log(typeof output.content)
        // console.log(Array.isArray(output.content))
        // res.json(output.content)

        // res.json(response.structuredResponse.ingredients)

        res.json(response)
    })


    app.listen(8000, () => {
        console.log("server is running at port 8000")
    })
}

startServer()