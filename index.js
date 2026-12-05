require("dotenv").config()
const express =require("express")
const multer = require("multer")
const {createAgent,initChatModel,HumanMessage} = require("langchain")
const {MemorySaver}= require("@langchain/langgraph")

const axios = require("axios")

const app = express()

app.use(express.json())
const upload= multer({storage:multer.memoryStorage()})

async function startLLM() {
    const llm = await initChatModel("google:gemini-3.5-flash-lite",{
    temperature:0.7,
    maxTokens:1000,
    maxRetries:3,
    timeout:60
})

// system prompt: structure or rules of response

const systemPrompt=`
    you are senior software engineer and you are expert in javascript and nodejs and you have to answer the questions in a very simple way and you have to give the code examples if user ask for it.
    also follow the below rules:
    1. you have to answer the questions in a very simple way.
    2. you have to give the code examples if user ask for it.
    3. if question is not related to programming then you have to decline the question and you have to say that you are not able to answer this question because you are expert in programming only.
`

// scope : global , any local scope , local scope ,global scope


// openai:gpt-4.0

// store conversations at RAM in my PC
const agent= createAgent({model:llm,checkpointer:new MemorySaver(),apiKey:`${process.env.GOOGLE_API_KEY}`})

// media: pdf , image , audio
// multimodal: text , image , audio


app.get("/",(req,res)=>{
    res.send("AI Agent")
})


// {
//       type: "image",
//       source_type: "base64",
//       mime_type: "image/jpeg",
//       data: "AAAAIGZ0eXBtcDQyAAAAAGlzb21tcDQyAAACAGlzb2...",
//     },
app.post("/chatbot",upload.single("user_image"),async(req,res)=>{

    
    const prompt = req.body.prompt || "error"


    const response= await agent.invoke(
        {
        messages:[
            // {"role":"human","content":prompt}
            new HumanMessage({
                content:[
                    { type: "text", text: prompt },
                        {
                        type: "image",
                        source_type: "base64",
                        mime_type: req.file.mimetype,
                        data:req.file.buffer.toString("base64")
                        },]
            })
        ]
    },{
        configurable:{
            "thread_id":"5"
        }
    }
)

    res.json(response)
})

// app.post("/gemini",async(req,res)=>{

//     const  response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions",{
//         method:"POST",
//         headers:{
//             "x-goog-api-key": `${process.env.GOOGLE_API_KEY}`,
//             "Content-Type": "application/json"
//         },
//         body:JSON.stringify({
//             model: "gemini-3.5-flash-lite",
//             input: "what is js"
//         })
        
//     })
//     const data = await response.json()

//     res.json(data)
// })

app.listen(8000,()=>{
    console.log("server is running at port 8000")
})

}

startLLM()