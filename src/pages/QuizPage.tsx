import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useUI } from '../components/UIProvider';
import { colors } from '../lib/theme';

const PAPER_SIZE = 100;
const SECONDS_PER_QUESTION = 60;

export default function QuizPage() {
  // المسار بقى /quiz/practice/:branchId أو /quiz/mock — بدل ما نعتمد
  // على بيانات مؤقتة كانت بتضيع لو المستخدم حدّث الصفحة وسط الامتحان
  const { mode, branchId } = useParams();
  const sessionType = mode === 'mock' ? 'mock_exam' : 'practice';
  const isMockExam = sessionType === 'mock_exam';

  const { session } = useAuth();
  const { toast, confirm } = useUI();
  const navigate = useNavigate();

  const [questions, setQuestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const [score, setScore] = useState(0);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);

  const [currentPaper, setCurrentPaper] = useState(1);
  const [onBreak, setOnBreak] = useState(false);
  const [paper1Score, setPaper1Score] = useState(0);

  const scoreRef = useRef(0);
  const sessionIdRef = useRef<string | null>(null);
  const finishedRef = useRef(false);

  useEffect(() => { scoreRef.current = score; }, [score]);
  useEffect(() => { sessionIdRef.current = sessionId; }, [sessionId]);
  useEffect(() => { finishedRef.current = finished; }, [finished]);

  const paperStart = isMockExam ? (currentPaper - 1) * PAPER_SIZE : 0;
  const paperEnd = isMockExam ? Math.min(currentPaper * PAPER_SIZE, questions.length) : questions.length;
  const paperQuestionCount = paperEnd - paperStart;
  const questionNumberInPaper = currentIndex - paperStart + 1;
  const hasSecondPaper = isMockExam && questions.length > PAPER_SIZE;

  useEffect(() => {
    loadQuestions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // تحذير قبل ما المستخدم يقفل التبويب أو يحدّث الصفحة وسط امتحان
  // المحاكاة — الامتحان طويل ومجهوده كبير، وكان هيضيع من غير أي تنبيه
  useEffect(() => {
    if (!isMockExam) return;
    function handler(e: BeforeUnloadEvent) {
      if (finishedRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    }
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isMockExam]);

  useEffect(() => {
    if (!isMockExam || timeLeft === null || finished || onBreak) return;
    if (timeLeft <= 0) {
      handlePaperTimeUp();
      return;
    }
    const timer = setTimeout(() => setTimeLeft((t) => (t !== null ? t - 1 : null)), 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, isMockExam, finished, onBreak]);

  function formatTime(seconds: number) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  function handlePaperTimeUp() {
    if (currentPaper === 1 && hasSecondPaper) {
      setPaper1Score(scoreRef.current);
      setOnBreak(true);
    } else {
      finishQuiz();
    }
  }

  function startSecondPaper() {
    setCurrentPaper(2);
    setCurrentIndex(PAPER_SIZE);
    setSelected(null);
    setShowAnswer(false);
    setOnBreak(false);
    const secondPaperCount = Math.min(PAPER_SIZE, questions.length - PAPER_SIZE);
    setTimeLeft(secondPaperCount * SECONDS_PER_QUESTION);
  }

  const finishQuiz = useCallback(async () => {
    setFinished(true);
    finishedRef.current = true;
    if (sessionIdRef.current) {
      await supabase
        .from('quiz_sessions')
        .update({ correct_answers: scoreRef.current, finished_at: new Date().toISOString() })
        .eq('id', sessionIdRef.current);
    }
  }, []);

  async function loadQuestions() {
    setLoading(true);
    setLoadError(null);

    let query = supabase.from('questions').select('*');
    if (branchId) query = query.eq('branch_id', branchId);

    const { data: allQuestions, error } = await query;
    if (error) {
      console.error('[Quiz] خطأ في تحميل الأسئلة:', error);
      setLoadError('حصل خطأ في تحميل الأسئلة. اتأكد إن النت شغال وحاول تاني.');
      setLoading(false);
      return;
    }

    const limit = isMockExam ? PAPER_SIZE * 2 : 15;
    const shuffled = [...(allQuestions || [])].sort(() => Math.random() - 0.5).slice(0, limit);

    if (shuffled.length === 0) {
      setLoadError('لسه مفيش أسئلة متاحة هنا. جرّب فرع تاني أو ارجع بعدين.');
      setLoading(false);
      return;
    }

    setQuestions(shuffled);

    if (isMockExam) {
      const firstPaperCount = Math.min(PAPER_SIZE, shuffled.length);
      setTimeLeft(firstPaperCount * SECONDS_PER_QUESTION);
    }

    // بننشئ جلسة الاختبار قبل ما نسمح بأي إجابة، عشان كل إجابة تترّبط
    // بجلستها صح (قبل كده كان ممكن أول إجابة تتسجّل من غير جلسة)
    const { data: newSession } = await supabase
      .from('quiz_sessions')
      .insert({
        user_id: session?.user.id,
        branch_id: branchId || null,
        session_type: sessionType,
        total_questions: shuffled.length,
      })
      .select()
      .single();
    if (newSession) {
      setSessionId(newSession.id);
      sessionIdRef.current = newSession.id;
    }

    setLoading(false);
  }

  async function handleSelect(option: string) {
    if (showAnswer) return;
    const q = questions[currentIndex];
    if (!q) return;

    setSelected(option);
    setShowAnswer(true);

    const isCorrect = option === q.correct_option;
    if (isCorrect) {
      scoreRef.current += 1;
      setScore(scoreRef.current);
    }

    const { error } = await supabase.from('question_attempts').insert({
      user_id: session?.user.id,
      question_id: q.id,
      selected_option: option,
      is_correct: isCorrect,
      attempt_session_id: sessionIdRef.current,
    });
    if (error) console.error('[Quiz] خطأ في تسجيل الإجابة:', error);

    supabase.rpc('record_activity').then(() => {}, () => {});
  }

  async function handleNext() {
    const isLastInPaper = currentIndex + 1 >= paperEnd;
    if (!isLastInPaper) {
      setCurrentIndex((i) => i + 1);
      setSelected(null);
      setShowAnswer(false);
      return;
    }
    if (isMockExam && currentPaper === 1 && hasSecondPaper) {
      setPaper1Score(scoreRef.current);
      setOnBreak(true);
    } else {
      await finishQuiz();
    }
  }

  async function handleExit() {
    if (!isMockExam || finished) {
      navigate(-1);
      return;
    }
    const ok = await confirm(
      'لو خرجت دلوقتي، الامتحان هينتهي وإجاباتك اللي فاتت هتتحفظ لكن مش هتقدر تكمل.',
      { title: 'متأكد إنك عايز تخرج؟', confirmText: 'إنهاء وخروج' }
    );
    if (ok) {
      await finishQuiz();
      navigate(-1);
    }
  }

  if (loading) {
    return (
      <div className="page no-nav">
        <div className="spinner" />
        <div style={{ color: colors.textDim, textAlign: 'center' }}>جاري تحميل الأسئلة...</div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="page no-nav" style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 36, marginTop: 60, marginBottom: 12 }}>📭</div>
        <div style={{ color: colors.textDim, lineHeight: 1.8, marginBottom: 24 }}>{loadError}</div>
        <button className="btn-primary" onClick={() => navigate(-1)}>رجوع</button>
      </div>
    );
  }

  if (onBreak) {
    const p1Total = Math.min(PAPER_SIZE, questions.length);
    const p1Percentage = Math.round((paper1Score / p1Total) * 100);
    const secondPaperCount = Math.min(PAPER_SIZE, questions.length - PAPER_SIZE);
    return (
      <div className="page no-nav" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div style={{ background: colors.surface, borderRadius: 16, padding: 24, border: `1px solid ${colors.border}` }}>
          <div style={{ color: colors.part2, fontSize: 18, fontWeight: 800, textAlign: 'center', marginBottom: 16 }}>خلصت الورقة الأولى ✓</div>
          <div style={{ fontSize: 44, fontWeight: 900, textAlign: 'center' }}>{p1Percentage}%</div>
          <div style={{ color: colors.textDim, fontSize: 14, textAlign: 'center', marginTop: 6 }}>إجابتك صح في {paper1Score} من {p1Total} سؤال</div>
          <div style={{ height: 1, background: colors.border, margin: '22px 0' }} />
          <div style={{ color: colors.part1, fontSize: 15, fontWeight: 800, textAlign: 'center' }}>الورقة الثانية</div>
          <div style={{ fontSize: 15, textAlign: 'center', marginTop: 6, fontWeight: 600 }}>
            {secondPaperCount} سؤال · {formatTime(secondPaperCount * SECONDS_PER_QUESTION)}
          </div>
          <div style={{ color: colors.textFaint, fontSize: 13, textAlign: 'center', marginTop: 12, lineHeight: 1.7 }}>
            خد راحتك شوية، والمؤقت هيبدأ من أول ما تضغط "ابدأ الورقة الثانية".
          </div>
          <button className="btn-primary" style={{ marginTop: 20 }} onClick={startSecondPaper}>ابدأ الورقة الثانية</button>
          <button
            style={{ width: '100%', textAlign: 'center', padding: 14, marginTop: 6, background: 'none', color: colors.textFaint, fontSize: 13 }}
            onClick={finishQuiz}
          >
            إنهاء الامتحان دلوقتي
          </button>
        </div>
      </div>
    );
  }

  if (finished) {
    const percentage = Math.round((score / questions.length) * 100);
    return (
      <div className="page no-nav" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontSize: 56, fontWeight: 900 }}>{percentage}%</div>
        <div style={{ color: colors.textDim, fontSize: 16, marginTop: 12, marginBottom: 8 }}>
          إجابتك صح في {score} من {questions.length} سؤال
        </div>
        {isMockExam && hasSecondPaper && (
          <div style={{ color: colors.textFaint, fontSize: 13, marginBottom: 24 }}>
            الورقة الأولى: {paper1Score} · الورقة الثانية: {score - paper1Score}
          </div>
        )}
        <button className="btn-primary" style={{ maxWidth: 240 }} onClick={() => navigate(-1)}>رجوع</button>
      </div>
    );
  }

  const q = questions[currentIndex];
  if (!q) {
    return (
      <div className="page no-nav">
        <div className="spinner" />
      </div>
    );
  }

  const options = [
    { key: 'a', text: q.option_a },
    { key: 'b', text: q.option_b },
    { key: 'c', text: q.option_c },
    { key: 'd', text: q.option_d },
  ];

  return (
    <div className="page no-nav">
      <div className="header-row" style={{ marginBottom: 10 }}>
        <button className="icon-btn" onClick={handleExit}>›</button>
        <div style={{ flex: 1, textAlign: 'center' }}>
          {isMockExam && hasSecondPaper && (
            <div style={{ color: colors.part1, fontSize: 12, fontWeight: 800 }}>
              الورقة {currentPaper === 1 ? 'الأولى' : 'الثانية'}
            </div>
          )}
          <div style={{ color: colors.part2, fontSize: 13 }}>
            سؤال {isMockExam ? questionNumberInPaper : currentIndex + 1} من {isMockExam ? paperQuestionCount : questions.length}
          </div>
        </div>
        <span style={{ width: 26 }} />
      </div>

      {isMockExam && timeLeft !== null && (
        <div
          style={{
            background: timeLeft < 300 ? 'rgba(229,128,121,0.15)' : colors.surface,
            borderRadius: 8, padding: '6px 12px', marginBottom: 14, textAlign: 'center',
          }}
        >
          <span style={{ color: timeLeft < 300 ? colors.danger : colors.textDim, fontSize: 15, fontWeight: 700 }}>
            ⏱ {formatTime(timeLeft)}
          </span>
        </div>
      )}

      {/* شريط تقدّم بصري يوضّح للمستخدم فاضله قد إيه */}
      <div style={{ height: 4, background: colors.surface2, borderRadius: 2, marginBottom: 18, overflow: 'hidden' }}>
        <div
          style={{
            width: `${((isMockExam ? questionNumberInPaper : currentIndex + 1) / (isMockExam ? paperQuestionCount : questions.length)) * 100}%`,
            height: '100%', background: colors.part2, transition: 'width 0.25s ease',
          }}
        />
      </div>

      <div style={{ color: colors.text, fontSize: 18, fontWeight: 700, textAlign: 'right', marginBottom: 20, lineHeight: 1.6 }}>
        {q.question_text}
      </div>

      {options.map((opt) => {
        const isSelected = selected === opt.key;
        const isCorrectOption = showAnswer && opt.key === q.correct_option;
        const isWrongSelected = showAnswer && isSelected && opt.key !== q.correct_option;
        return (
          <button
            key={opt.key}
            style={{
              width: '100%', textAlign: 'right',
              background: isCorrectOption ? '#14532D' : isWrongSelected ? '#7F1D1D' : colors.surface,
              borderRadius: 12, padding: 16, marginBottom: 10,
              border: `1px solid ${isCorrectOption ? '#16A34A' : isWrongSelected ? '#DC2626' : colors.border}`,
              color: colors.text, fontSize: 15, lineHeight: 1.6,
            }}
            onClick={() => handleSelect(opt.key)}
            disabled={showAnswer}
          >
            {opt.text}
          </button>
        );
      })}

      {showAnswer && q.explanation && (
        <div style={{ background: colors.surface, borderRadius: 12, padding: 16, marginTop: 8 }}>
          <div style={{ color: colors.part2, fontWeight: 700, textAlign: 'right', marginBottom: 6 }}>الشرح:</div>
          <div style={{ color: '#CBD5E1', textAlign: 'right', lineHeight: 1.8 }}>{q.explanation}</div>
        </div>
      )}

      {showAnswer && (
        <button className="btn-primary" style={{ marginTop: 20 }} onClick={handleNext}>
          {currentIndex + 1 < paperEnd
            ? 'السؤال التالي'
            : isMockExam && currentPaper === 1 && hasSecondPaper
            ? 'إنهاء الورقة الأولى'
            : 'إنهاء الامتحان'}
        </button>
      )}
    </div>
  );
}
