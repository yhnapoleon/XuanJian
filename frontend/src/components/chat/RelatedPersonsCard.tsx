import React, { useState, useEffect } from 'react';
import { getRelatedPersons, addRelatedPerson, updateRelatedPerson, deleteRelatedPerson } from '../../services/api';

interface Birth {
  year: number; month: number; day: number;
  hour?: number; minute?: number;
  gender?: number; lon?: number; lat?: number;
  locationName?: string;
}

interface Person {
  id?: number;
  name: string;
  relationship: string;
  birth?: Birth | null;
  notes?: string | null;
}

interface Props {
  onClose: () => void;
  onSaved: () => void;
}

const RELATION_OPTIONS = ['伴侣', '父母', '子女', '兄弟姐妹', '挚友', '师长', '同事', '其他'];

export default function RelatedPersonsCard({ onClose, onSaved }: Props) {
  const [persons, setPersons] = useState<Person[]>([]);
  const [editing, setEditing] = useState<Person | null>(null);
  const [form, setForm] = useState<Person>(emptyForm());
  const [showForm, setShowForm] = useState(false);

  function emptyForm(): Person {
    return {
      name: '',
      relationship: '伴侣',
      birth: null,
      notes: '',
    };
  }

  useEffect(() => { loadPersons(); }, []);

  async function loadPersons() {
    const persons = await getRelatedPersons();
    setPersons(persons);
  }

  async function handleSave() {
    if (!form.name || !form.relationship) return;
    const payload: any = { name: form.name, relationship: form.relationship };
    if (form.birth?.year) payload.birth = form.birth;
    if (form.notes) payload.notes = form.notes;
    if (editing?.id) await updateRelatedPerson(editing.id, payload);
    else await addRelatedPerson(payload);
    setEditing(null); setShowForm(false); setForm(emptyForm());
    await loadPersons();
    onSaved();
  }

  async function handleDelete(id: number) {
    await deleteRelatedPerson(id);
    await loadPersons();
    onSaved();
  }

  function startEdit(p: Person) {
    setEditing(p);
    setForm({ ...p, birth: p.birth || null, notes: p.notes || '' });
    setShowForm(true);
  }

  function startAdd() {
    setEditing(null);
    setForm(emptyForm());
    setShowForm(true);
  }

  const birthForm = (b: Birth | null | undefined, set: (u: Partial<Person>) => void) => (
    <div className="grid grid-cols-3 gap-1">
      <input type="number" placeholder="年" value={b?.year || ''} onChange={e => set({ birth: { ...(b || {} as Birth), year: +e.target.value, month: b?.month || 1, day: b?.day || 1 } })}
        className="bg-[#0a0a1a] border border-ink-border rounded px-2 py-1 text-paper text-xs" />
      <input type="number" placeholder="月" value={b?.month || ''} onChange={e => set({ birth: { ...(b || {} as Birth), year: b?.year || 2000, month: +e.target.value, day: b?.day || 1 } })}
        className="bg-[#0a0a1a] border border-ink-border rounded px-2 py-1 text-paper text-xs" />
      <input type="number" placeholder="日" value={b?.day || ''} onChange={e => set({ birth: { ...(b || {} as Birth), year: b?.year || 2000, month: b?.month || 1, day: +e.target.value } })}
        className="bg-[#0a0a1a] border border-ink-border rounded px-2 py-1 text-paper text-xs" />
      <input type="number" placeholder="时" value={b?.hour || ''} onChange={e => set({ birth: { ...(b || {} as Birth), year: b?.year || 2000, month: b?.month || 1, day: b?.day || 1, hour: +e.target.value } })}
        className="bg-[#0a0a1a] border border-ink-border rounded px-2 py-1 text-paper text-xs" />
      <input type="number" placeholder="分" value={b?.minute || ''} onChange={e => set({ birth: { ...(b || {} as Birth), year: b?.year || 2000, month: b?.month || 1, day: b?.day || 1, hour: b?.hour || 0, minute: +e.target.value } })}
        className="bg-[#0a0a1a] border border-ink-border rounded px-2 py-1 text-paper text-xs" />
      <select value={b?.gender ?? 1} onChange={e => set({ birth: { ...(b || {} as Birth), year: b?.year || 2000, month: b?.month || 1, day: b?.day || 1, gender: +e.target.value } })}
        className="bg-[#0a0a1a] border border-ink-border rounded px-2 py-1 text-paper text-xs">
        <option value={1}>男</option>
        <option value={0}>女</option>
      </select>
    </div>
  );

  return (
    <div className="bg-[#0f0f2a] border border-gold/30 rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-gold text-sm font-bold">👥 关联人员</h3>
        <button onClick={startAdd} className="text-xs text-gold/60 hover:text-gold">+ 录入新人</button>
      </div>

      {/* 已录入人员卡片 */}
      {persons.length === 0 && (
        <p className="text-paper/25 text-xs text-center py-3">
          尚无关联人员。对爻光说「把家人录入穷观阵」即可添加。
        </p>
      )}
      {persons.map(p => (
        <div key={p.id} className="bg-black/20 rounded-lg p-2 mb-2 flex items-center justify-between group">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-paper text-sm font-medium truncate">{p.name}</span>
              <span className="text-xs px-1.5 py-0.5 rounded bg-gold/10 text-gold/70">{p.relationship}</span>
            </div>
            {p.birth?.year && (
              <div className="text-paper/30 text-[10px] mt-0.5">
                {p.birth.year}/{String(p.birth.month).padStart(2,'0')}/{String(p.birth.day).padStart(2,'0')} · {p.birth.locationName || ''}
              </div>
            )}
            {p.notes && <div className="text-paper/30 text-[10px] mt-0.5">{p.notes}</div>}
          </div>
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity ml-2 shrink-0">
            <button onClick={() => startEdit(p)} className="text-paper/30 hover:text-gold text-[10px]">编辑</button>
            <button onClick={() => p.id && handleDelete(p.id)} className="text-red-400/30 hover:text-red-400 text-[10px]">删除</button>
          </div>
        </div>
      ))}

      {/* 新增/编辑表单 */}
      {showForm && (
        <div className="mt-3 pt-3 border-t border-ink-border">
          <h4 className="text-xs text-gold/60 mb-2">{editing ? '编辑人员' : '录入穷观阵'}</h4>
          <div className="space-y-2">
            <div className="flex gap-2">
              <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="姓名" className="flex-1 bg-[#0a0a1a] border border-ink-border rounded px-2 py-1 text-paper text-xs" />
              <select value={form.relationship} onChange={e => setForm({ ...form, relationship: e.target.value })}
                className="bg-[#0a0a1a] border border-ink-border rounded px-2 py-1 text-paper text-xs w-24">
                {RELATION_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div>
              <div className="text-paper/30 text-[10px] mb-1">出生信息（可选）</div>
              {birthForm(form.birth, (u) => setForm({ ...form, ...u }))}
            </div>
            <input value={form.notes || ''} onChange={e => setForm({ ...form, notes: e.target.value })}
              placeholder="备注（可选）" className="w-full bg-[#0a0a1a] border border-ink-border rounded px-2 py-1 text-paper text-xs" />
            <div className="flex gap-2">
              <button onClick={handleSave} className="flex-1 bg-gold/20 hover:bg-gold/30 text-gold rounded px-3 py-1.5 text-xs font-medium">保存</button>
              <button onClick={() => { setShowForm(false); setEditing(null); }}
                className="text-paper/30 hover:text-paper text-xs">取消</button>
            </div>
          </div>
        </div>
      )}

      <button onClick={onClose} className="mt-3 w-full text-paper/20 hover:text-paper/40 text-xs">收起</button>
    </div>
  );
}
