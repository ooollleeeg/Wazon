import { FormEvent, useEffect, useState } from 'react';
import { useDocumentSettings } from '../../context/DocumentSettingsContext';
import { DocumentSettings } from '../../utils/documentSettings';
import './styles/DocumentSettingsTab.css';

export default function DocumentSettingsTab() {
  const { settings, isLoading, loadError, saveSettings } = useDocumentSettings();
  const [formData, setFormData] = useState(settings);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => setFormData(settings), [settings]);

  const updateField = <K extends keyof DocumentSettings>(
    field: K,
    value: DocumentSettings[K],
  ) => {
    setFormData((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setIsSaving(true);

    try {
      await saveSettings({
        ...formData,
        workPerformer: formData.workPerformer.trim(),
        licenseDetails: formData.licenseDetails.trim(),
      });
      setSuccess('Налаштування збережено.');
    } catch (saveError) {
      setError((saveError as Error).message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className='generic-form document-settings'>
      <div className='form-header'>
        <h2 className='form-title'>
          ⚙️ Значення за замовчуванням для документів
        </h2>
      </div>
      <form className='document-settings-form' onSubmit={handleSubmit}>
        <div className='form-section'>
          <p className='document-settings-description'>
            Значення використовуються як початкові для нових документів. Їх
            можна змінити безпосередньо у формі документа. Збережені документи
            не змінюються.
          </p>

          {loadError && (
            <div className='error-message document-settings-message' role='alert'>
              {loadError}
            </div>
          )}
          {error && (
            <div className='error-message document-settings-message' role='alert'>
              {error}
            </div>
          )}
          {success && (
            <div className='document-settings-message success' role='status'>
              {success}
            </div>
          )}

          <div className='form-grid document-settings-grid'>
            <div className='form-group'>
              <label htmlFor='document-settings-performer'>
                Виконавець робіт
              </label>
              <input
                id='document-settings-performer'
                type='text'
                value={formData.workPerformer}
                onChange={(event) =>
                  updateField('workPerformer', event.target.value)
                }
                maxLength={500}
              />
            </div>

            <div className='form-group document-settings-wide'>
              <label htmlFor='document-settings-license'>
                Реквізити Дозволу (ліцензії)
              </label>
              <textarea
                id='document-settings-license'
                value={formData.licenseDetails}
                onChange={(event) =>
                  updateField('licenseDetails', event.target.value)
                }
                rows={3}
                maxLength={500}
              />
            </div>

            <div className='form-group'>
              <label htmlFor='document-settings-categorization-years'>
                Термін дії акта категоріювання (календарних років)
              </label>
              <input
                id='document-settings-categorization-years'
                type='number'
                min={1}
                step={1}
                value={formData.categorizationValidityYears}
                onChange={(event) =>
                  updateField(
                    'categorizationValidityYears',
                    Number(event.target.value),
                  )
                }
                required
              />
              <small>Рахується від дати реєстрації акта.</small>
            </div>

            <div className='form-group'>
              <label htmlFor='document-settings-attestation-years'>
                Термін дії акта атестації (календарних років)
              </label>
              <input
                id='document-settings-attestation-years'
                type='number'
                min={1}
                step={1}
                value={formData.attestationValidityYears}
                onChange={(event) =>
                  updateField(
                    'attestationValidityYears',
                    Number(event.target.value),
                  )
                }
                required
              />
              <small>Рахується від дати реєстрації в ДССЗЗІ.</small>
            </div>

            <div className='form-group'>
              <label htmlFor='document-settings-control-months'>
                Термін дії протоколу інструментального контролю (календарних
                місяців)
              </label>
              <input
                id='document-settings-control-months'
                type='number'
                min={1}
                step={1}
                value={formData.instrumentalControlValidityMonths}
                onChange={(event) =>
                  updateField(
                    'instrumentalControlValidityMonths',
                    Number(event.target.value),
                  )
                }
                required
              />
              <small>Рахується від дати реєстрації протоколу.</small>
            </div>
          </div>
        </div>
        <div className='form-actions document-settings-actions'>
          <button
            className='btn-submit'
            type='submit'
            disabled={isSaving || isLoading}
          >
            {isLoading
              ? 'Завантаження...'
              : isSaving
                ? 'Збереження...'
                : 'Зберегти налаштування'}
          </button>
        </div>
      </form>
    </section>
  );
}
