import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { colors } from '../lib/theme';

export default function WrongAnswersPage() {
  const { session } = useAuth();
  const [wrongQuestions, setWrongQuestions] = useState<any[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    loadWrongQuestions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadWrongQuestions() {
    const { data: attempts } = await supabase
      .from('question_attempts')
      .select('question_id, is_correct, created_at')
      .eq('user_id', session?.user.id)
      .order('created_at', { ascending: false });
    if (!attempts) return;

    const latestByQuestion = new Map();
    attempts.forEach((a) => {
      if (!latestByQuestion.has(a.question_id)) latestByQuestion.set(a.question_id, a);
    });

    const wrongIds = Array.from(latestByQuestion.values()).filter((a: any) => !a.is_correct).map((a: any) => a.question_id);
    if (wrongIds.length === 0) {
      setWrongQuestions([]);
      return;
    }
    const { data: questions } = await supabase.from('questions').select('*').in('id', wrongIds);
    setWrongQuestions(questions || []);
  }

  return (
    <div className="page no-nav">
      <div className="header-row">
        <button className="icon-btn" onClick={() => navigate(-1)}>›</button>
        <div className="header-title">مراجعة الأسئلة الخطأ</div>
        <span style={{ width: 26 }} />
      </div>

      {wrongQuestions.length === 0 && (
        <div style={{ color: colors.textDim, textAlign: 'center', marginTop: 60 }}>ممتاز! مفيش أسئلة محتاجة مراجعة دلوقتي 🎉</div>
      )}

      {wrongQuestions.map((q) => (
        <div key={q.id} className="card">
          <div style={{ color: colors.text, fontSize: 15, fontWeight: 700, textAlign: 'right', marginBottom: 10 }}>{q.question_text}</div>
          <div style={{ background: '#14532D', borderRadius: 8, padding: 10, marginBottom: 8 }}>
            <div style={{ color: '#86EFAC', fontSize: 12, textAlign: 'right' }}>الإجابة الصح:</div>
            <div style={{ color: '#fff', fontSize: 14, textAlign: 'right', marginTop: 4, fontWeight: 600 }}>{q[`option_${q.correct_option}`]}</div>
          </div>
          {q.explanation && <div style={{ color: colors.textDim, fontSize: 13, textAlign: 'right', lineHeight: 1.6 }}>{q.explanation}</div>}
        </div>
      ))}
    </div>
  );
}
