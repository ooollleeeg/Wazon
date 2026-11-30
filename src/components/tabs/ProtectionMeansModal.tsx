import { useState } from 'react';
import DeleteConfirmModal from '../modals/DeleteConfirmModal';
import {
  AssignedProtectionObject,
  ProtectionMean,
} from './ProtectionMeansTable';

interface ProtectionMeansModalProps {
  mean: ProtectionMean;
  onClose: () => void;
  onNavigate: (mean: ProtectionMean, object?: AssignedProtectionObject) => void;
  onEdit?: (mean: ProtectionMean) => void;
  onDelete?: () => void;
  onAssignmentChange?: () => void;
}

const ProtectionMeansModal = ({
  mean,
  onClose,
  onNavigate,
  onEdit,
  onDelete,
  onAssignmentChange,
}: ProtectionMeansModalProps) => {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [removingAssignment, setRemovingAssignment] = useState<string | null>(
    null,
  );
  const [assignmentToReturn, setAssignmentToReturn] =
    useState<AssignedProtectionObject | null>(null);
  const handleDeleteClick = () => {
    setShowDeleteConfirm(true);
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      const response = await fetch(
        `/api/protection-means/inventory/${mean.id}`,
        {
          method: 'DELETE',
        },
      );

      if (!response.ok) {
        throw new Error('Помилка при видаленні засобу');
      }

      onDelete?.();
      onClose();
    } catch (err) {
      console.error('❌ Error deleting protection mean:', err);
      alert('Помилка при видаленні засобу');
    } finally {
      setDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  const formatDate = (dateStr?: string | number | null) => {
    if (!dateStr) return '—';
    const value = String(dateStr);
    if (value.includes('-')) {
      const [year, month, day] = value.split('-');
      return `${day}.${month}.${year}`;
    }
    return value;
  };

  const getDepartmentLabel = (dept?: string) => {
    const map: Record<string, string> = {
      apparatus: 'Підрозділ апарату',
      territorial: 'Територіальний підрозділ',
      in_warehouse: 'Склад',
    };
    return (dept && map[dept]) || dept || '—';
  };

  const getObjectTypeLabel = (object: { objectType?: string }) => {
    const map: Record<string, string> = {
      AS: 'АС',
      SP: 'Службове приміщення',
      KRT: 'КРТ',
      IKS: 'ІКС',
      ІКС: 'ІКС',
      KTZI: 'КТЗІ',
      INVENTORY: 'Запас (склад)',
    };
    return (
      (object.objectType && map[object.objectType]) || object.objectType || '—'
    );
  };

  const handleRemoveAssignment = async (object: AssignedProtectionObject) => {
    const assignmentKey = `${object.objectType}-${object.objectId}`;
    setRemovingAssignment(assignmentKey);
    try {
      const response = await fetch(
        `/api/protection-means/${mean.id}/assignments`,
        {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            objectType: object.objectType,
            objectId: object.objectId,
            name: mean.name,
            serialNumber: mean.serialNumber,
            invertarNumber: mean.invertarNumber,
          }),
        },
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'Помилка при поверненні засобу на склад');
      }

      onAssignmentChange?.();
      onClose();
    } catch (err) {
      console.error('❌ Error returning protection mean to inventory:', err);
      alert(
        err instanceof Error
          ? err.message
          : 'Помилка при поверненні засобу на склад',
      );
    } finally {
      setRemovingAssignment(null);
      setAssignmentToReturn(null);
    }
  };

  const assignedObject: AssignedProtectionObject = {
    ...mean.assignedObjects?.[0],
    objectId:
      mean.objectType === 'KTZI'
        ? mean.ktziId || mean.objectId
        : mean.objectId || mean.assignedObjects?.[0]?.objectId,
    objectType: mean.objectType || mean.assignedObjects?.[0]?.objectType,
  };
  const isKtzi = assignedObject.objectType === 'KTZI';

  return (
    <div className='modal-overlay' onClick={onClose}>
      <div
        className='modal-content protection-mean-details'
        onClick={(e) => e.stopPropagation()}
        role='dialog'
        aria-modal='true'
        aria-labelledby='protection-mean-title'
      >
        <div className='modal-header'>
          <h2 id='protection-mean-title'>{mean.name}</h2>
          <button className='modal-close' onClick={onClose} aria-label='Закрити'>
            ✕
          </button>
        </div>

        <div className='modal-body'>
          {/* Основна інформація про засіб */}
          <section className='modal-section'>
            <h3>📋 Інформація про засіб</h3>
            <div className='info-grid'>
              <div className='info-item'>
                <label>Категорія:</label>
                <strong>{mean.category || '—'}</strong>
              </div>
              <div className='info-item'>
                <label>Назва:</label>
                <strong>{mean.name || '—'}</strong>
              </div>
              <div className='info-item'>
                <label>Статус:</label>
                <strong>
                  {mean.status === 'installed'
                    ? '✅ Встановлено'
                    : '🔄 На складі'}
                </strong>
              </div>
              <div className='info-item'>
                <label>Серійний номер:</label>
                <strong>{mean.serialNumber || '—'}</strong>
              </div>
              <div className='info-item'>
                <label>Інвентарний номер:</label>
                <strong>{mean.invertarNumber || '—'}</strong>
              </div>
              <div className='info-item'>
                <label>Дата виготовлення:</label>
                <strong>
                  {mean.releaseYear ? formatDate(mean.releaseYear) : '—'}
                </strong>
              </div>
              <div className='info-item'>
                <label>Термін експлуатації виробника:</label>
                <strong>
                  {mean.manufacturerExploitationTerm
                    ? formatDate(mean.manufacturerExploitationTerm)
                    : '—'}
                </strong>
              </div>
              <div className='info-item'>
                <label>Інформація про сертифікат:</label>
                <strong>{mean.certificateInfo || '—'}</strong>
              </div>
              {(mean.inStockDate || mean.status === 'in_stock') && (
                <div className='info-item'>
                  <label>Дата надходження на склад:</label>
                  <strong>{formatDate(mean.inStockDate)}</strong>
                </div>
              )}
              <div className='info-item full-width'>
                <label>Примітки:</label>
                <p>{mean.notes || '—'}</p>
              </div>
            </div>
          </section>

          {/* Інформація про установку (якщо встановлено) */}
          {mean.status === 'installed' &&
            (mean.objectName || assignedObject.objectId) && (
              <section className='modal-section'>
                <h3>
                  {isKtzi
                    ? '🏢 Встановлено на КТЗІ'
                    : "🏢 Встановлено на об'єкті"}
                </h3>
                <div className='info-grid'>
                  {!isKtzi && (
                    <>
                      <div className='info-item'>
                        <label>Тип об'єкту:</label>
                        <strong>{getObjectTypeLabel(assignedObject)}</strong>
                      </div>
                      <div className='info-item'>
                        <label>Назва об'єкту:</label>
                        <strong>
                          {mean.objectName || assignedObject.objectName || '—'}
                        </strong>
                      </div>
                    </>
                  )}
                  <div className='info-item'>
                    <label>Адреса:</label>
                    <strong>
                      {mean.ktziAddress || mean.objectAddress || assignedObject.objectAddress || '—'}
                    </strong>
                  </div>
                  <div className='info-item'>
                    <label>Номер приміщення:</label>
                    <strong>
                      {mean.ktziPremisesNumber || mean.premisesNumber || assignedObject.premisesNumber || '—'}
                    </strong>
                  </div>
                  <div className='info-item'>
                    <label>Назва підрозділу:</label>
                    <strong>
                      {mean.ktziSubdivisionName || mean.subdivisionName || assignedObject.subdivisionName || '—'}
                    </strong>
                  </div>
                  <div className='info-item'>
                    <label>Тип підрозділу:</label>
                    <strong>
                      {getDepartmentLabel(mean.departmentType || assignedObject.departmentType)}
                    </strong>
                  </div>
                </div>
                <div className='protection-mean-location-actions'>
                  {assignedObject.objectId && (
                    <button
                      type='button'
                      className='btn-primary'
                      onClick={() => onNavigate(mean, assignedObject)}
                    >
                      → Перейти до{' '}
                      {isKtzi ? 'КТЗІ' : getObjectTypeLabel(assignedObject)}
                    </button>
                  )}
                  {isKtzi && mean.ktziId && (
                    <button
                      type='button'
                      className='btn-secondary'
                      onClick={() => setAssignmentToReturn(assignedObject)}
                      disabled={removingAssignment !== null}
                    >
                      {removingAssignment ? 'Повернення...' : 'Повернути на склад'}
                    </button>
                  )}
                </div>
              </section>
            )}
        </div>

        <div className='modal-footer'>
          <button
            className='btn-edit'
            onClick={() => onEdit?.(mean)}
            title='Редагувати засіб'
          >
            ✏️ Редагувати
          </button>
          {mean.status === 'in_stock' && (
            <>
              <button
                className='btn-delete'
                onClick={handleDeleteClick}
                title='Видалити засіб зі складу'
              >
                🗑️ Видалити
              </button>
            </>
          )}
        </div>

        {/* Модаль підтвердження видалення */}
        {showDeleteConfirm && (
          <DeleteConfirmModal
            fullName={`${mean.name} (S/N: ${mean.serialNumber || '—'})`}
            onConfirm={handleConfirmDelete}
            onCancel={() => setShowDeleteConfirm(false)}
            isLoading={deleting}
          />
        )}

        {assignmentToReturn && (
          <DeleteConfirmModal
            fullName={mean.name}
            title='Повернення на склад'
            message={
              <>
                Засіб ТЗІ <strong>{mean.name}</strong> буде знято з КТЗІ та
                повернуто на склад.
              </>
            }
            subtext=''
            confirmLabel='Так, повернути'
            cancelLabel='Ні, залишити'
            onConfirm={() => void handleRemoveAssignment(assignmentToReturn)}
            onCancel={() => setAssignmentToReturn(null)}
            isLoading={removingAssignment !== null}
          />
        )}
      </div>
    </div>
  );
};

export default ProtectionMeansModal;
