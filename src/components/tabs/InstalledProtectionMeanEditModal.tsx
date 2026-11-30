import { useState } from 'react';
import { PROTECTION_MEANS_CATEGORIES } from '../../constants/protectionMeansCategories';
import '../../styles/ProtectionMeansTab.css';

export type InstalledProtectionMean = {
  id: string | number;
  objectType: 'KTZI' | 'AS' | 'IKS';
  category: string;
  name: string;
  serialNumber?: string | null;
  invertarNumber?: string | null;
  releaseYear?: string | number | null;
  manufacturerExploitationTerm?: string | null;
  certificateInfo?: string | null;
  notes?: string | null;
};

type Props = {
  mean: InstalledProtectionMean;
  onClose: () => void;
  onSaved: () => void;
};

export default function InstalledProtectionMeanEditModal({ mean, onClose, onSaved }: Props) {
  const isKzz = mean.objectType !== 'KTZI';
  const isDateInput = (value: string | number | null | undefined) =>
    !value || /^\d{4}-\d{2}-\d{2}$/.test(String(value));
  const [form, setForm] = useState({
    category: mean.category,
    name: mean.name,
    serialNumber: mean.serialNumber || '',
    invertarNumber: mean.invertarNumber || '',
    releaseYear: String(mean.releaseYear || ''),
    manufacturerExploitationTerm: mean.manufacturerExploitationTerm || '',
    certificateInfo: mean.certificateInfo || '',
    notes: mean.notes || '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      const response = await fetch(
        `/api/protection-means/installed/${mean.objectType}/${mean.id}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Не вдалося зберегти засіб');
      onSaved();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Не вдалося зберегти засіб');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className='modal-overlay'>
      <div className='modal-content' role='dialog' aria-modal='true' aria-labelledby='edit-mean-title'>
        <div className='modal-header'>
          <h2 id='edit-mean-title'>Редагування засобу ТЗІ</h2>
          <button type='button' className='modal-close' onClick={onClose} disabled={saving} aria-label='Закрити'>✕</button>
        </div>
        <form className='protection-means-form modal-body' onSubmit={submit}>
          {error && <div className='error-message' role='alert'>{error}</div>}
          <div className='form-row'>
            <div className='form-group'>
              <label htmlFor='edit-mean-category'>Категорія *</label>
              <select id='edit-mean-category' value={form.category} disabled={isKzz} required
                onChange={(event) => setForm({ ...form, category: event.target.value })}>
                {!PROTECTION_MEANS_CATEGORIES.some((category) => category.name === form.category) &&
                  <option value={form.category}>{form.category}</option>}
                {PROTECTION_MEANS_CATEGORIES.filter((category) => isKzz || category.id !== 8).map((category) =>
                  <option key={category.id} value={category.name}>{category.name}</option>)}
              </select>
            </div>
            <div className='form-group'>
              <label htmlFor='edit-mean-name'>Назва засобу *</label>
              <input id='edit-mean-name' value={form.name} required
                onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </div>
          </div>
          <div className='form-row'>
            <div className='form-group'>
              <label htmlFor='edit-mean-serial'>Серійний номер</label>
              <input id='edit-mean-serial' value={form.serialNumber}
                onChange={(event) => setForm({ ...form, serialNumber: event.target.value })} />
            </div>
            {!isKzz && <div className='form-group'>
              <label htmlFor='edit-mean-inventory'>Інвентарний номер</label>
              <input id='edit-mean-inventory' value={form.invertarNumber}
                onChange={(event) => setForm({ ...form, invertarNumber: event.target.value })} />
            </div>}
          </div>
          <div className='form-row'>
            <div className='form-group'>
              <label htmlFor='edit-mean-release'>{isKzz ? 'Дата експертного висновку' : 'Дата або рік виготовлення'}</label>
              <input id='edit-mean-release' type={isDateInput(mean.releaseYear) ? 'date' : 'text'} value={form.releaseYear}
                placeholder='РРРР-ММ-ДД або РРРР'
                onChange={(event) => setForm({ ...form, releaseYear: event.target.value })} />
            </div>
            <div className='form-group'>
              <label htmlFor='edit-mean-term'>Термін експлуатації виробника</label>
              <input id='edit-mean-term' type={isDateInput(mean.manufacturerExploitationTerm) ? 'date' : 'text'} value={form.manufacturerExploitationTerm}
                placeholder='РРРР-ММ-ДД'
                onChange={(event) => setForm({ ...form, manufacturerExploitationTerm: event.target.value })} />
            </div>
          </div>
          <div className='form-group'>
            <label htmlFor='edit-mean-certificate'>{isKzz ? 'Номер експертного висновку' : 'Інформація про сертифікат'}</label>
            <input id='edit-mean-certificate' value={form.certificateInfo}
              onChange={(event) => setForm({ ...form, certificateInfo: event.target.value })} />
          </div>
          <div className='form-group'>
            <label htmlFor='edit-mean-notes'>Примітки</label>
            <textarea id='edit-mean-notes' rows={3} value={form.notes}
              onChange={(event) => setForm({ ...form, notes: event.target.value })} />
          </div>
          <div className='form-actions'>
            <button type='submit' className='btn-primary' disabled={saving}>{saving ? 'Збереження...' : '💾 Зберегти'}</button>
            <button type='button' className='btn-secondary' onClick={onClose} disabled={saving}>Скасувати</button>
          </div>
        </form>
      </div>
    </div>
  );
}
