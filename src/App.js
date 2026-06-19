import React, { useState, useCallback } from 'react';
import './App.css';

const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس'];

const uid = () => Math.random().toString(36).slice(2, 9);
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const fmtTime = (t) => {
  const [h, m] = t.split(':').map(Number);
  const period = h < 12 ? 'ص' : 'م';
  const hour = h % 12 || 12;
  return `${hour}:${String(m).padStart(2, '0')} ${period}`;
};

const COLORS = [
  { bg: '#EEF2FF', border: '#818CF8', text: '#3730A3' },
  { bg: '#F0FDF4', border: '#4ADE80', text: '#166534' },
  { bg: '#FFF7ED', border: '#FB923C', text: '#9A3412' },
  { bg: '#FDF2F8', border: '#E879F9', text: '#86198F' },
  { bg: '#F0F9FF', border: '#38BDF8', text: '#0C4A6E' },
  { bg: '#FFFBEB', border: '#FBBF24', text: '#92400E' },
  { bg: '#FFF1F2', border: '#FB7185', text: '#9F1239' },
  { bg: '#F0FDFA', border: '#2DD4BF', text: '#134E4A' },
];

function buildTeacherColors(data, grades) {
  const teachers = new Set();
  DAYS.forEach(d => grades.forEach(g => (data[d]?.[g] || []).forEach(e => teachers.add(e.teacher))));
  const map = {};
  [...teachers].forEach((t, i) => { map[t] = COLORS[i % COLORS.length]; });
  return map;
}

function initData(grades) {
  const d = {};
  DAYS.forEach(day => { d[day] = {}; grades.forEach(g => { d[day][g] = []; }); });
  return d;
}

const EMPTY_FORM = { teacher: '', subject: '', start: '08:00', end: '09:00' };

export default function App() {
  const [grades, setGrades] = useState(['الصف الأول', 'الصف الثاني', 'الصف الثالث', 'الصف الرابع', 'الصف الخامس']);
  const [data, setData] = useState(() => initData(['الصف الأول', 'الصف الثاني', 'الصف الثالث', 'الصف الرابع', 'الصف الخامس']));
  const [modal, setModal] = useState(null); // { day, grade, id? }
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [filterTeacher, setFilterTeacher] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Grade management
  const [gradeModal, setGradeModal] = useState(false);
  const [newGrade, setNewGrade] = useState('');
  const [editGradeIdx, setEditGradeIdx] = useState(null);
  const [editGradeName, setEditGradeName] = useState('');
  const [gradeError, setGradeError] = useState('');

  const teacherColors = buildTeacherColors(data, grades);

  const allTeachers = () => {
    const s = new Set();
    DAYS.forEach(d => grades.forEach(g => (data[d]?.[g] || []).forEach(e => s.add(e.teacher))));
    return [...s].sort();
  };

  const checkConflict = useCallback((day, grade, start, end, excludeId, teacher) => {
    if (toMin(end) <= toMin(start)) return 'وقت النهاية يجب أن يكون بعد وقت البداية';
    const s = toMin(start), e = toMin(end);
    const norm = (str) => str.trim().replace(/\s+/g, ' ').toLowerCase();

    // 1) تعارض في نفس الصف (أي مدرس)
    for (const entry of (data[day]?.[grade] || [])) {
      if (entry.id === excludeId) continue;
      const es = toMin(entry.start), ee = toMin(entry.end);
      if (s < ee && e > es)
        return `تعارض في ${grade} — يوجد حصة "${entry.subject}" للـ${entry.teacher} (${fmtTime(entry.start)} – ${fmtTime(entry.end)})`;
    }

    // 2) نفس المدرس في أي صف آخر (أو نفس الصف) في نفس اليوم ونفس الوقت
    if (teacher) {
      for (const g of grades) {
        for (const entry of (data[day]?.[g] || [])) {
          if (entry.id === excludeId) continue;
          if (norm(entry.teacher) === norm(teacher)) {
            const es = toMin(entry.start), ee = toMin(entry.end);
            if (s < ee && e > es)
              return `⚠️ المدرس/ة "${teacher}" غير متاح/ة — لديه/ا حصة في ${g} (${fmtTime(entry.start)} – ${fmtTime(entry.end)}) في نفس الوقت`;
          }
        }
      }
    }
    return null;
  }, [data, grades]);

  const openAdd = (day, grade) => {
    setModal({ day, grade });
    setForm(EMPTY_FORM);
    setError('');
  };

  const openEdit = (day, grade, id) => {
    const entry = data[day][grade].find(x => x.id === id);
    if (!entry) return;
    setModal({ day, grade, id });
    setForm({ teacher: entry.teacher, subject: entry.subject, start: entry.start, end: entry.end });
    setError('');
  };

  const save = () => {
    const { teacher, subject, start, end } = form;
    if (!teacher.trim() || !subject.trim()) { setError('يرجى ملء اسم المدرس والمادة'); return; }
    const conflict = checkConflict(modal.day, modal.grade, start, end, modal.id || null, teacher.trim());
    if (conflict) { setError(conflict); return; }
    setData(prev => {
      const next = { ...prev, [modal.day]: { ...prev[modal.day], [modal.grade]: [...(prev[modal.day]?.[modal.grade] || [])] } };
      if (modal.id) {
        const arr = next[modal.day][modal.grade];
        const idx = arr.findIndex(x => x.id === modal.id);
        if (idx > -1) arr[idx] = { ...arr[idx], teacher: teacher.trim(), subject: subject.trim(), start, end };
      } else {
        next[modal.day][modal.grade].push({ id: uid(), teacher: teacher.trim(), subject: subject.trim(), start, end });
      }
      return next;
    });
    setModal(null);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    const { day, grade, id } = deleteTarget;
    setData(prev => ({
      ...prev,
      [day]: { ...prev[day], [grade]: prev[day][grade].filter(x => x.id !== id) }
    }));
    setDeleteTarget(null);
  };

  // Grade management
  const addGrade = () => {
    const name = newGrade.trim();
    if (!name) { setGradeError('اكتب اسم الصف'); return; }
    if (grades.includes(name)) { setGradeError('الصف موجود بالفعل'); return; }
    setGrades(prev => [...prev, name]);
    setData(prev => {
      const next = { ...prev };
      DAYS.forEach(d => { next[d] = { ...next[d], [name]: [] }; });
      return next;
    });
    setNewGrade('');
    setGradeError('');
  };

  const deleteGrade = (g) => {
    setGrades(prev => prev.filter(x => x !== g));
    setData(prev => {
      const next = { ...prev };
      DAYS.forEach(d => { const copy = { ...next[d] }; delete copy[g]; next[d] = copy; });
      return next;
    });
  };

  const startEditGrade = (idx) => {
    setEditGradeIdx(idx);
    setEditGradeName(grades[idx]);
    setGradeError('');
  };

  const saveEditGrade = () => {
    const name = editGradeName.trim();
    if (!name) { setGradeError('اكتب اسم الصف'); return; }
    const oldName = grades[editGradeIdx];
    if (name !== oldName && grades.includes(name)) { setGradeError('الاسم موجود بالفعل'); return; }
    setGrades(prev => prev.map((g, i) => i === editGradeIdx ? name : g));
    if (name !== oldName) {
      setData(prev => {
        const next = { ...prev };
        DAYS.forEach(d => {
          const copy = { ...next[d] };
          copy[name] = copy[oldName] || [];
          delete copy[oldName];
          next[d] = copy;
        });
        return next;
      });
    }
    setEditGradeIdx(null);
    setEditGradeName('');
    setGradeError('');
  };

  const activeFilter = filterTeacher;

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-content">
          <div className="header-title">
            <span className="header-icon">📅</span>
            <div>
              <h1>جدول الحصص</h1>
              <p className="header-sub">إدارة مواعيد المدرسين والصفوف</p>
            </div>
          </div>
          <div className="header-actions">
            <select
              className="filter-select"
              value={filterTeacher}
              onChange={e => setFilterTeacher(e.target.value)}
            >
              <option value="">كل المدرسين</option>
              {allTeachers().map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <button className="btn btn-outline" onClick={() => { setGradeModal(true); setGradeError(''); setNewGrade(''); setEditGradeIdx(null); }}>
              ✏️ إدارة الصفوف
            </button>
          </div>
        </div>
      </header>

      <main className="main">
        {/* Legend */}
        {allTeachers().length > 0 && (
          <div className="legend">
            {allTeachers().map(t => {
              const c = teacherColors[t] || COLORS[0];
              return (
                <div
                  key={t}
                  className={`legend-item ${activeFilter === t ? 'active' : ''}`}
                  style={{ borderColor: c.border, background: activeFilter === t ? c.bg : undefined }}
                  onClick={() => setFilterTeacher(activeFilter === t ? '' : t)}
                >
                  <span className="legend-dot" style={{ background: c.border }}></span>
                  {t}
                </div>
              );
            })}
            {activeFilter && <button className="clear-filter" onClick={() => setFilterTeacher('')}>✕ مسح الفلتر</button>}
          </div>
        )}

        <div className="table-scroll">
          <table className="schedule-table">
            <thead>
              <tr>
                <th className="day-col">اليوم</th>
                {grades.map(g => <th key={g}>{g}</th>)}
              </tr>
            </thead>
            <tbody>
              {DAYS.map(day => (
                <tr key={day}>
                  <td className="day-cell">{day}</td>
                  {grades.map(grade => {
                    const entries = (data[day]?.[grade] || [])
                      .filter(e => !activeFilter || e.teacher === activeFilter)
                      .sort((a, b) => toMin(a.start) - toMin(b.start));
                    return (
                      <td key={grade} className="slot-cell">
                        {entries.map(e => {
                          const c = teacherColors[e.teacher] || COLORS[0];
                          return (
                            <div
                              key={e.id}
                              className="entry-card"
                              style={{ background: c.bg, borderColor: c.border }}
                            >
                              <div className="entry-subject" style={{ color: c.text }}>{e.subject}</div>
                              <div className="entry-teacher" style={{ color: c.text }}>{e.teacher}</div>
                              <div className="entry-time">{fmtTime(e.start)} – {fmtTime(e.end)}</div>
                              <div className="entry-actions">
                                <button className="icon-btn edit" onClick={() => openEdit(day, grade, e.id)} title="تعديل">✏️</button>
                                <button className="icon-btn del" onClick={() => setDeleteTarget({ day, grade, id: e.id })} title="حذف">🗑️</button>
                              </div>
                            </div>
                          );
                        })}
                        <button className="add-slot-btn" onClick={() => openAdd(day, grade)}>
                          + إضافة حصة
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>

      {/* Add/Edit Modal */}
      {modal && (
        <div className="overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{modal.id ? 'تعديل حصة' : 'إضافة حصة'}</h2>
              <p className="modal-sub">{modal.grade} · {modal.day}</p>
            </div>
            <div className="modal-body">
              <label>اسم المدرس
                <input
                  list="teachers-dl"
                  value={form.teacher}
                  onChange={e => setForm(f => ({ ...f, teacher: e.target.value }))}
                  placeholder="مثال: أ. أحمد محمد"
                />
                <datalist id="teachers-dl">
                  {allTeachers().map(t => <option key={t} value={t} />)}
                </datalist>
              </label>
              <label>المادة الدراسية
                <input
                  value={form.subject}
                  onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
                  placeholder="مثال: رياضيات"
                />
              </label>
              <div className="time-row">
                <label>وقت البداية
                  <input type="time" value={form.start} onChange={e => setForm(f => ({ ...f, start: e.target.value }))} />
                </label>
                <label>وقت النهاية
                  <input type="time" value={form.end} onChange={e => setForm(f => ({ ...f, end: e.target.value }))} />
                </label>
              </div>
              {error && <div className="error-box">⚠️ {error}</div>}
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setModal(null)}>إلغاء</button>
              <button className="btn btn-primary" onClick={save}>{modal.id ? 'حفظ التعديل' : 'إضافة الحصة'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {deleteTarget && (
        <div className="overlay" onClick={() => setDeleteTarget(null)}>
          <div className="modal modal-sm" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>تأكيد الحذف</h2>
            </div>
            <div className="modal-body">
              <p className="confirm-text">هل أنت متأكد من حذف هذه الحصة؟ لا يمكن التراجع.</p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setDeleteTarget(null)}>إلغاء</button>
              <button className="btn btn-danger" onClick={confirmDelete}>حذف</button>
            </div>
          </div>
        </div>
      )}

      {/* Grade Manager Modal */}
      {gradeModal && (
        <div className="overlay" onClick={() => setGradeModal(false)}>
          <div className="modal modal-grades" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>إدارة الصفوف الدراسية</h2>
              <p className="modal-sub">أضف أو عدّل أو احذف الصفوف</p>
            </div>
            <div className="modal-body">
              <div className="grades-list">
                {grades.map((g, i) => (
                  <div key={g} className="grade-row">
                    {editGradeIdx === i ? (
                      <>
                        <input
                          className="grade-edit-input"
                          value={editGradeName}
                          onChange={e => setEditGradeName(e.target.value)}
                          onKeyDown={e => e.key === 'Enter' && saveEditGrade()}
                          autoFocus
                        />
                        <button className="btn btn-primary btn-sm" onClick={saveEditGrade}>حفظ</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => setEditGradeIdx(null)}>إلغاء</button>
                      </>
                    ) : (
                      <>
                        <span className="grade-name">{g}</span>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="icon-btn edit" onClick={() => startEditGrade(i)} title="تعديل">✏️</button>
                          <button className="icon-btn del" onClick={() => deleteGrade(g)} title="حذف">🗑️</button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
              <div className="add-grade-row">
                <input
                  value={newGrade}
                  onChange={e => setNewGrade(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addGrade()}
                  placeholder="اسم الصف الجديد..."
                  className="grade-edit-input"
                />
                <button className="btn btn-primary btn-sm" onClick={addGrade}>+ إضافة</button>
              </div>
              {gradeError && <div className="error-box">⚠️ {gradeError}</div>}
            </div>
            <div className="modal-footer">
              <button className="btn btn-primary" onClick={() => setGradeModal(false)}>تم</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
