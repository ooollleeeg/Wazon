import { FormEvent, useEffect, useState } from 'react';
import { useDocumentSettings } from '../../context/DocumentSettingsContext';
import { DocumentSettings } from '../../utils/documentSettings';
import DeleteConfirmModal from '../modals/DeleteConfirmModal';
import './styles/DocumentSettingsTab.css';

export default function DocumentSettingsTab() {
  const { settings, isLoading, loadError, saveSettings } = useDocumentSettings();
  const [formData, setFormData] = useState(settings);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [backupFile, setBackupFile] = useState<File | null>(null);
  const [verifiedBackup, setVerifiedBackup] = useState<File | null>(null);
  const [databaseError, setDatabaseError] = useState('');
  const [databaseMessage, setDatabaseMessage] = useState('');
  const [isDatabaseBusy, setIsDatabaseBusy] = useState(false);
  const [showRestoreConfirmation, setShowRestoreConfirmation] = useState(false);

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

  const getApiError = async (response: Response) => {
    if (response.status === 413) {
      return 'Файл завеликий для перевірки або відновлення (максимум 1 ГБ).';
    }
    if (response.headers.get('content-type')?.includes('application/json')) {
      const body = await response.json();
      if (typeof body.error === 'string') return body.error;
    }
    return `Не вдалося виконати запит (код ${response.status}).`;
  };

  const downloadBackup = async () => {
    setDatabaseError('');
    setDatabaseMessage('');
    setIsDatabaseBusy(true);
    try {
      const response = await fetch('/api/database/backup');
      if (!response.ok) {
        throw new Error(await getApiError(response));
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `vazon-backup-${new Date()
        .toISOString()
        .replace(/[:.]/g, '-')}.sqlite`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      setDatabaseMessage(
        'Резервну копію створено та передано для завантаження.',
      );
    } catch (backupError) {
      setDatabaseError((backupError as Error).message);
    } finally {
      setIsDatabaseBusy(false);
    }
  };

  const verifyBackup = async () => {
    if (!backupFile) return;
    setDatabaseError('');
    setDatabaseMessage('');
    setVerifiedBackup(null);
    setIsDatabaseBusy(true);
    try {
      const response = await fetch('/api/database/backup/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: backupFile,
      });
      if (!response.ok) {
        throw new Error(await getApiError(response));
      }
      const result = await response.json();
      setVerifiedBackup(backupFile);
      setDatabaseMessage(result.message);
    } catch (verifyError) {
      setDatabaseError((verifyError as Error).message);
    } finally {
      setIsDatabaseBusy(false);
    }
  };

  const restoreBackup = async () => {
    if (!backupFile || verifiedBackup !== backupFile) return;

    setDatabaseError('');
    setDatabaseMessage('');
    setIsDatabaseBusy(true);
    try {
      const response = await fetch('/api/database/backup/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: backupFile,
      });
      if (!response.ok) {
        throw new Error(await getApiError(response));
      }
      const result = await response.json();
      setDatabaseMessage(
        `${result.message} Захисну копію збережено в папці backups поруч із базою: ${result.safetyBackup}`,
      );
      setVerifiedBackup(null);
    } catch (restoreError) {
      setDatabaseError((restoreError as Error).message);
    } finally {
      setIsDatabaseBusy(false);
    }
  };

  return (
    <div className='document-settings-layout'>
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

      <section
        className='generic-form document-settings database-backup-section'
        aria-labelledby='database-backup-title'
      >
        <div className='form-header'>
          <h2 className='form-title' id='database-backup-title'>
            Резервування та відновлення бази даних
          </h2>
        </div>
        <div className='form-section'>
          <p className='document-settings-description'>
            Резервна копія завантажується як файл SQLite. Перед відновленням
            перевірте її цілісність. Поточна база автоматично копіюється перед
            заміною.
          </p>

          {databaseError && (
            <div className='error-message document-settings-message' role='alert'>
              {databaseError}
            </div>
          )}
          {databaseMessage && (
            <div className='document-settings-message success' role='status'>
              {databaseMessage}
            </div>
          )}

          <div className='form-group database-backup-file'>
            <label htmlFor='database-backup-file'>
              Файл резервної копії для перевірки або відновлення
            </label>
            <input
              id='database-backup-file'
              type='file'
              accept='.sqlite,.sqlite3,.db,application/vnd.sqlite3'
              disabled={isDatabaseBusy}
              onChange={(event) => {
                setBackupFile(event.target.files?.[0] || null);
                setVerifiedBackup(null);
                setDatabaseError('');
                setDatabaseMessage('');
              }}
            />
          </div>
        </div>

        <div className='form-actions document-settings-actions database-backup-actions'>
          <button
            className='btn-submit'
            type='button'
            onClick={downloadBackup}
            disabled={isDatabaseBusy}
          >
            {isDatabaseBusy ? 'Виконується...' : 'Створити резервну копію'}
          </button>
          <button
            className='btn-submit'
            type='button'
            onClick={verifyBackup}
            disabled={isDatabaseBusy || !backupFile}
          >
            Перевірити копію
          </button>
          <button
            className='btn-submit database-restore-button'
            type='button'
            onClick={() => setShowRestoreConfirmation(true)}
            disabled={
              isDatabaseBusy ||
              !backupFile ||
              verifiedBackup !== backupFile
            }
          >
            Відновити з копії
          </button>
        </div>
      </section>
      {showRestoreConfirmation && (
        <DeleteConfirmModal
          fullName='резервної копії'
          title='Підтвердити відновлення'
          message='Поточні дані буде замінено даними з вибраної резервної копії.'
          subtext='Перед заміною застосунок створить захисну копію поточної бази.'
          confirmLabel='Відновити базу'
          cancelLabel='Скасувати'
          onCancel={() => setShowRestoreConfirmation(false)}
          onConfirm={() => {
            setShowRestoreConfirmation(false);
            void restoreBackup();
          }}
        />
      )}
    </div>
  );
}
