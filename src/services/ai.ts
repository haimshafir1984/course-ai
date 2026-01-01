import { GoogleGenerativeAI } from "@google/generative-ai";

const API_KEY = import.meta.env.VITE_GOOGLE_API_KEY;

if (!API_KEY) {
  console.error("חסר מפתח API! בדוק את קובץ .env.local");
}

const genAI = new GoogleGenerativeAI(API_KEY);

// משתמשים במודל היציב מתוך הרשימה שלך
const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

const cleanJSON = (text: string) => {
  return text.replace(/```json/g, "").replace(/```/g, "").trim();
};

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function generateWithRetry(prompt: string, context: string, retries = 2) {
  console.log(`🚀 [${context}] מתחיל שליחה ל-AI...`); // לוג התחלה
  
  for (let i = 0; i <= retries; i++) {
    try {
      const result = await model.generateContent(prompt);
      const response = result.response.text();
      console.log(`✅ [${context}] התקבלה תשובה! (אורך: ${response.length} תווים)`); // לוג הצלחה
      return response;
    } catch (error: any) {
      console.warn(`⚠️ [${context}] שגיאה בניסיון ${i + 1}:`, error.message);
      
      if ((error.message?.includes("429") || error.status === 429) && i < retries) {
        console.log(`⏳ [${context}] עומס יתר. ממתין 7 שניות...`);
        await delay(7000);
        continue;
      }
      throw error;
    }
  }
  throw new Error("Failed after retries");
}

export const generateSyllabus = async (topic: string) => {
  const prompt = `
    You are an expert curriculum developer. Create a comprehensive syllabus in Hebrew for a course about: "${topic}".
    Target audience: Beginners to Intermediate.
    Structure: At least 4 modules, each with 2-3 lessons.
    Return ONLY a raw JSON object (no markdown) with this structure:
    {
      "courseTitle": "שם הקורס",
      "description": "תיאור קצר",
      "modules": [{ "id": 1, "title": "שם המודול", "lessons": [{ "id": 1, "title": "נושא השיעור" }] }]
    }
  `;
  
  const text = await generateWithRetry(prompt, "Syllabus");
  return JSON.parse(cleanJSON(text));
};

export const generateLesson = async (lessonTitle: string, courseTitle: string) => {
  const prompt = `
    Act as a professional teacher. Write a full lesson in Hebrew about "${lessonTitle}" (from the course "${courseTitle}").
    Guidelines:
    - Language: Fluent, professional Hebrew.
    - Format: Markdown.
    - Structure: Introduction, Core Concepts, Real World Example, Summary.
    - Tone: Encouraging and clear.
  `;

  return await generateWithRetry(prompt, "Lesson");
};

export const generateQuiz = async (lessonContent: string) => {
  const prompt = `
    Based on the text below, create 3 multiple-choice questions in Hebrew.
    Return ONLY a raw JSON array with this structure:
    [{"question": "...", "options": ["..."], "correctAnswer": 0}]
    Text: ${lessonContent.substring(0, 4000)}
  `;

  const text = await generateWithRetry(prompt, "Quiz");
  return JSON.parse(cleanJSON(text));
};