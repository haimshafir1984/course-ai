import { useState, useEffect } from 'react';
import { generateSyllabus, generateLesson, generateQuiz } from './services/ai';
import ReactMarkdown from 'react-markdown';
import { 
  BookOpen, 
  Loader2, 
  CheckCircle2, 
  PlayCircle, 
  GraduationCap, 
  LayoutDashboard,
  ArrowRight,
  Sparkles,
  History,
  Trash2
} from 'lucide-react';
import { motion } from 'framer-motion';

// --- Types ---
// הוספנו שדה 'content' לשיעור כדי לשמור את הטקסט אחרי שנוצר
interface Lesson { id: number; title: string; content?: string; } 
interface Module { id: number; title: string; lessons: Lesson[]; }
interface Course { id: string; courseTitle: string; description: string; modules: Module[]; createdAt: number; }
interface Question { question: string; options: string[]; correctAnswer: number; }

function App() {
  // --- State ---
  const [topic, setTopic] = useState('');
  const [currentCourse, setCurrentCourse] = useState<Course | null>(null);
  const [savedCourses, setSavedCourses] = useState<Course[]>([]); // רשימת הקורסים השמורים
  
  // Loading States
  const [isGeneratingCourse, setIsGeneratingCourse] = useState(false);
  const [loadingLessonId, setLoadingLessonId] = useState<number | null>(null);
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);

  // Content State
  const [selectedLesson, setSelectedLesson] = useState<{modId: number, lesson: Lesson} | null>(null);
  
  // Quiz State
  const [quiz, setQuiz] = useState<Question[] | null>(null);
  const [showQuiz, setShowQuiz] = useState(false);
  const [quizScore, setQuizScore] = useState<number | null>(null);
  const [userAnswers, setUserAnswers] = useState<number[]>([]);

  // --- Persistence Logic (טעינה ושמירה) ---

  // 1. טעינה ראשונית מהזיכרון כשפותחים את האתר
  useEffect(() => {
    const saved = localStorage.getItem('nano_courses');
    if (saved) {
      try {
        setSavedCourses(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load history");
      }
    }
  }, []);

  // 2. פונקציית עזר לשמירה בזיכרון
  const saveToStorage = (updatedCourses: Course[]) => {
    setSavedCourses(updatedCourses);
    localStorage.setItem('nano_courses', JSON.stringify(updatedCourses));
  };

  const deleteCourse = (courseId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('האם למחוק את הקורס מההיסטוריה?')) {
      const updated = savedCourses.filter(c => c.id !== courseId);
      saveToStorage(updated);
    }
  };

  // --- Actions ---

  const handleStart = async () => {
    if (!topic.trim()) return;
    setIsGeneratingCourse(true);
    try {
      const data = await generateSyllabus(topic);
      
      // הוספת מזהה ייחודי ותאריך לקורס החדש
      const newCourse: Course = { 
        ...data, 
        id: Date.now().toString(),
        createdAt: Date.now() 
      };

      setCurrentCourse(newCourse);
      
      // שמירה בהיסטוריה
      const updatedList = [newCourse, ...savedCourses];
      saveToStorage(updatedList);
      
    } catch (e) {
      alert('שגיאה ביצירת הקורס. בדוק את הקונסול לפרטים.');
    } finally {
      setIsGeneratingCourse(false);
    }
  };

  const loadHistoryCourse = (course: Course) => {
    setCurrentCourse(course);
  };

  const loadLesson = async (modId: number, lesson: Lesson) => {
    // איפוס תצוגה
    setSelectedLesson({ modId, lesson });
    setQuiz(null);
    setShowQuiz(false);
    setQuizScore(null);
    setUserAnswers([]);
    
    // בדיקה: האם השיעור כבר קיים בזיכרון? (חסכון בזמן ובכסף!)
    if (lesson.content) {
      console.log("✅ טוען שיעור מהזיכרון (ללא שימוש ב-AI)");
      return; 
    }

    // אם לא קיים - מייצרים אותו
    setLoadingLessonId(lesson.id);
    try {
      console.log("🚀 מייצר שיעור חדש...");
      const content = await generateLesson(lesson.title, currentCourse!.courseTitle);
      
      // --- עדכון המבנה ושמירה בזיכרון ---
      if (currentCourse) {
        // 1. מעתיקים את הקורס הנוכחי בצורה עמוקה
        const updatedCourse = { ...currentCourse };
        
        // 2. מוצאים את המודול והשיעור ומעדכנים את התוכן
        const modIndex = updatedCourse.modules.findIndex(m => m.id === modId);
        const lessonIndex = updatedCourse.modules[modIndex].lessons.findIndex(l => l.id === lesson.id);
        
        updatedCourse.modules[modIndex].lessons[lessonIndex].content = content;
        updatedCourse.modules[modIndex].lessons[lessonIndex].title = lesson.title; // ליתר ביטחון

        // 3. מעדכנים את ה-State הנוכחי
        setCurrentCourse(updatedCourse);
        
        // 4. מעדכנים את השיעור שנבחר כרגע כדי שהתוכן יוצג
        setSelectedLesson({ modId, lesson: updatedCourse.modules[modIndex].lessons[lessonIndex] });

        // 5. מעדכנים את הרשימה הכללית ב-LocalStorage
        const updatedList = savedCourses.map(c => c.id === updatedCourse.id ? updatedCourse : c);
        saveToStorage(updatedList);
      }

    } catch (e) {
      console.error(e);
    } finally {
      setLoadingLessonId(null);
    }
  };

  const loadQuiz = async () => {
    // אם אין תוכן לשיעור, אי אפשר לעשות מבחן
    const content = selectedLesson?.lesson.content;
    if (!content) return;

    setIsGeneratingQuiz(true);
    try {
      const data = await generateQuiz(content);
      setQuiz(data);
      setUserAnswers(new Array(data.length).fill(-1));
      setShowQuiz(true);
    } catch (e) {
      alert('לא הצלחנו ליצור מבחן כרגע.');
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  const checkQuiz = () => {
    if (!quiz) return;
    let score = 0;
    quiz.forEach((q, i) => {
      if (q.correctAnswer === userAnswers[i]) score++;
    });
    setQuizScore(score);
  };

  // --- Views ---

  // 1. מסך נחיתה + היסטוריה
  if (!currentCourse) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center p-6 font-sans text-slate-50 overflow-y-auto" dir="rtl">
        <motion.div 
          initial={{ opacity: 0, y: 20 }} 
          animate={{ opacity: 1, y: 0 }}
          className="max-w-xl w-full text-center space-y-8 mt-10"
        >
          <div className="flex justify-center mb-6">
            <div className="p-4 bg-blue-600 rounded-2xl shadow-lg shadow-blue-500/20 relative">
              <Sparkles className="absolute -top-2 -right-2 text-yellow-300 animate-pulse" />
              <GraduationCap size={48} className="text-white" />
            </div>
          </div>
          
          <h1 className="text-5xl font-bold tracking-tight mb-2">
  Course<span className="text-blue-600">AI</span>
</h1>
<p className="text-slate-400 text-lg mb-8">
  הפוך כל נושא לקורס מלא תוך שניות.
</p>

          <div className="bg-slate-800 p-2 rounded-xl flex items-center border border-slate-700 focus-within:border-blue-500 transition-colors">
            <input 
              type="text" 
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="מה תרצה ללמוד היום?"
              className="bg-transparent w-full p-4 text-lg outline-none text-white placeholder-slate-500"
              onKeyDown={(e) => e.key === 'Enter' && handleStart()}
            />
            <button 
              onClick={handleStart}
              disabled={isGeneratingCourse || !topic}
              className="bg-blue-600 hover:bg-blue-500 text-white p-4 rounded-lg font-medium transition-all disabled:opacity-50 min-w-[60px] flex justify-center"
            >
              {isGeneratingCourse ? <Loader2 className="animate-spin" /> : <ArrowRight />}
            </button>
          </div>
        </motion.div>

        {/* --- אזור היסטוריה --- */}
        {savedCourses.length > 0 && (
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            transition={{ delay: 0.3 }}
            className="max-w-xl w-full mt-16"
          >
            <div className="flex items-center gap-2 mb-4 text-slate-400">
              <History size={20} />
              <h3 className="font-bold text-lg">קורסים קודמים</h3>
            </div>
            
            <div className="space-y-3">
              {savedCourses.map((c) => (
                <div 
                  key={c.id} 
                  onClick={() => loadHistoryCourse(c)}
                  className="bg-slate-800/50 hover:bg-slate-800 p-4 rounded-xl border border-slate-700/50 cursor-pointer transition-all flex justify-between items-center group"
                >
                  <div>
                    <h4 className="font-bold text-lg text-white group-hover:text-blue-400 transition-colors">{c.courseTitle}</h4>
                    <p className="text-sm text-slate-500">{new Date(c.createdAt).toLocaleDateString('he-IL')} • {c.modules.length} מודולים</p>
                  </div>
                  <button 
                    onClick={(e) => deleteCourse(c.id, e)}
                    className="text-slate-600 hover:text-red-400 p-2 opacity-0 group-hover:opacity-100 transition-opacity"
                    title="מחק קורס"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </div>
    );
  }

  // 2. מסך הקורס
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-900" dir="rtl">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 px-6 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <div className="bg-blue-600 p-2 rounded-lg text-white">
            <LayoutDashboard size={20} />
          </div>
          <div>
            <h1 className="font-bold text-lg leading-tight">{currentCourse.courseTitle}</h1>
            <p className="text-xs text-slate-400">נשמר אוטומטית</p>
          </div>
        </div>
        <button 
          onClick={() => setCurrentCourse(null)}
          className="text-sm text-slate-500 hover:text-blue-600 font-medium px-4 py-2 hover:bg-slate-100 rounded-lg transition-colors flex items-center gap-2"
        >
          <ArrowRight size={16} className="rotate-180" /> חזרה לראשי
        </button>
      </header>

      <div className="flex-1 max-w-7xl w-full mx-auto p-6 gap-8 grid grid-cols-1 lg:grid-cols-12">
        
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3 space-y-6 overflow-y-auto max-h-[calc(100vh-100px)] custom-scrollbar">
          <div className="space-y-4">
            {currentCourse.modules.map((mod) => (
              <div key={mod.id} className="space-y-2">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider px-2 sticky top-0 bg-slate-50 py-1">
                  {mod.title}
                </h3>
                <div className="space-y-1">
                  {mod.lessons.map((lesson) => (
                    <button
                      key={lesson.id}
                      onClick={() => loadLesson(mod.id, lesson)}
                      disabled={loadingLessonId !== null} 
                      className={`w-full text-right px-4 py-3 rounded-lg text-sm font-medium transition-all flex items-center justify-between group
                        ${selectedLesson?.lesson.id === lesson.id && selectedLesson.modId === mod.id 
                          ? 'bg-blue-600 text-white shadow-md' 
                          : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'}
                      `}
                    >
                      <span className="truncate ml-2">{lesson.title}</span>
                      
                      {/* אינדיקטורים: טעינה / יש תוכן שמור / אין כלום */}
                      {loadingLessonId === lesson.id ? (
                        <Loader2 size={16} className="animate-spin text-blue-500" />
                      ) : lesson.content ? (
                        <CheckCircle2 size={16} className={`text-green-500 ${selectedLesson?.lesson.id === lesson.id ? 'text-white' : ''}`} />
                      ) : (
                        selectedLesson?.lesson.id === lesson.id && <PlayCircle size={16} />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="lg:col-span-9">
          {!selectedLesson ? (
            <div className="h-full min-h-[500px] bg-white rounded-2xl border border-slate-200 flex flex-col items-center justify-center text-slate-400 p-8 text-center">
              <BookOpen size={64} className="mb-4 opacity-20" />
              <h2 className="text-xl font-medium text-slate-600">בחר שיעור מהתפריט</h2>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm min-h-[600px] p-8 lg:p-12 relative">
              <div className="max-w-3xl mx-auto">
                <h2 className="text-3xl font-bold text-slate-900 mb-8 pb-4 border-b border-slate-100">
                  {selectedLesson.lesson.title}
                </h2>

                {loadingLessonId === selectedLesson.lesson.id ? (
                  <div className="py-20 flex flex-col items-center justify-center text-slate-400 space-y-4">
                    <Loader2 size={48} className="animate-spin text-blue-600" />
                    <p className="text-lg animate-pulse">כותב את השיעור... (חד פעמי)</p>
                  </div>
                ) : (
                  <motion.div 
                    key={selectedLesson.lesson.id} // כופה ריענון אנימציה במעבר שיעור
                    initial={{ opacity: 0 }} 
                    animate={{ opacity: 1 }}
                  >
                    <article className="prose prose-slate prose-lg max-w-none">
                      {/* אם יש תוכן, מציגים אותו. אם לא, הודעת שגיאה */}
                      <ReactMarkdown>{selectedLesson.lesson.content || "לא נמצא תוכן. נסה שוב."}</ReactMarkdown>
                    </article>

                    <div className="mt-16 pt-8 border-t border-slate-100">
                      {!showQuiz ? (
                        <button 
                          onClick={loadQuiz}
                          disabled={isGeneratingQuiz}
                          className="w-full sm:w-auto flex items-center justify-center gap-2 bg-slate-900 text-white px-8 py-4 rounded-xl font-bold hover:bg-slate-800 transition-colors"
                        >
                          {isGeneratingQuiz ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
                          בחן את הידע שלך
                        </button>
                      ) : (
                        <div className="bg-slate-50 rounded-xl p-6 border border-slate-200">
                          <h3 className="text-xl font-bold mb-6">מבחן ידע</h3>
                          {quizScore === null ? (
                            <div className="space-y-8">
                              {quiz!.map((q, qIdx) => (
                                <div key={qIdx} className="space-y-3">
                                  <p className="font-medium text-lg">{qIdx + 1}. {q.question}</p>
                                  <div className="space-y-2">
                                    {q.options.map((opt, oIdx) => (
                                      <label 
                                        key={oIdx} 
                                        className={`flex items-center gap-3 p-4 rounded-lg border cursor-pointer transition-all
                                          ${userAnswers[qIdx] === oIdx 
                                            ? 'bg-blue-50 border-blue-500 ring-1 ring-blue-500' 
                                            : 'bg-white border-slate-200 hover:border-slate-300'}
                                        `}
                                      >
                                        <input 
                                          type="radio" 
                                          name={`q-${qIdx}`} 
                                          checked={userAnswers[qIdx] === oIdx}
                                          onChange={() => {
                                            const newAns = [...userAnswers];
                                            newAns[qIdx] = oIdx;
                                            setUserAnswers(newAns);
                                          }}
                                          className="text-blue-600 focus:ring-blue-600 w-4 h-4"
                                        />
                                        <span>{opt}</span>
                                      </label>
                                    ))}
                                  </div>
                                </div>
                              ))}
                              <button 
                                onClick={checkQuiz}
                                disabled={userAnswers.includes(-1)}
                                className="w-full bg-blue-600 text-white py-3 rounded-lg font-bold hover:bg-blue-500 disabled:opacity-50"
                              >
                                בדוק תשובות
                              </button>
                            </div>
                          ) : (
                            <div className="text-center py-8">
                              <h4 className="text-2xl font-bold mb-2">
                                ציון: {quizScore} / {quiz!.length}
                              </h4>
                              <button 
                                onClick={() => { setShowQuiz(false); setQuizScore(null); }}
                                className="text-blue-600 font-medium hover:underline"
                              >
                                סגור
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;