// Sakhi 2.0 optional AI backend. Keep OPENAI_API_KEY on the server only.
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const OpenAI = require("openai");
const app = express();
app.use(cors({origin: process.env.ALLOWED_ORIGIN ? process.env.ALLOWED_ORIGIN.split(",") : true}));
app.use(express.json({limit:"1mb"}));
app.use(express.static("."));
const client = process.env.OPENAI_API_KEY ? new OpenAI({apiKey:process.env.OPENAI_API_KEY}) : null;
app.get("/api/health",(req,res)=>res.json({status:"Sakhi backend ready",aiConfigured:!!client}));
app.post("/api/assistant",async(req,res)=>{
  try{
    const {mode,message,text}=req.body||{};
    if(mode==="health") return res.json({status:"Sakhi backend reachable",aiConfigured:!!client});
    if(!client) return res.status(503).json({error:"AI is not configured. Add OPENAI_API_KEY to your server environment."});
    let instructions, input;
    if(mode==="report"){
      instructions=`You are Sakhi, a cautious women's health education assistant. Explain the supplied medical document in plain language. Do not diagnose, prescribe, or tell the user to start/stop medication. Do not infer values that are unclear. Explicitly flag possible OCR errors and ask the user to verify all values, units and reference ranges against the original report. Explain that reference ranges vary and a clinician must interpret results in context. Organize the response into: document overview; values and terms identified (only if clearly present); what the results may generally relate to; limitations/uncertainties; questions to ask a clinician. If the text includes highly sensitive information, do not repeat unnecessary identifiers.`;
      input=`Filename: ${req.body.filename||"Uploaded report"}\nExtracted text:\n${String(text||"").slice(0,24000)}`;
    } else {
      instructions=`You are Sakhi, a warm, evidence-aware women's health education companion. Provide general information, not diagnosis. Encourage professional assessment for personal symptoms. Do not assume gender identity, sexual activity, pregnancy status, or anatomy. For urgent warning signs advise appropriate urgent medical care. Be clear about uncertainty and avoid unsupported claims.`;
      input=String(message||"").slice(0,5000);
    }
    const response=await client.responses.create({model:process.env.OPENAI_MODEL||"gpt-4.1-mini",instructions,input,max_output_tokens:1200});
    res.json({answer:response.output_text||"I couldn't generate a response."});
  }catch(err){console.error(err);res.status(500).json({error:"The AI service could not complete this request. Please try again later."})}
});
const port=process.env.PORT||3000;
app.listen(port,()=>console.log(`Sakhi server running at http://localhost:${port}`));
