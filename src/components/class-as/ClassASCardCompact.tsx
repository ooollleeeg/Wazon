import { highlightText } from '../../utils/searchUtils';
import './styles/ClassASCardCompact.css';

interface ClassASCardCompactProps {
  id: number;
  systemName: string;
  address: string;
  systemClass: string;
  subdivisionName?: string;
  objectType?: string;
  isProcessingSuspended?: boolean;
  searchTerm?: string;
  onClick: () => void;
}

export default function ClassASCardCompact({
  systemName,
  address,
  systemClass,
  subdivisionName,
  objectType,
  isProcessingSuspended = false,
  searchTerm = '',
  onClick,
}: ClassASCardCompactProps) {
  return (
    <div
      className={`class-as-compact-card ${isProcessingSuspended ? 'suspended' : ''}`}
      onClick={onClick}
    >
      <div className='class-as-compact-avatar'>🖥️</div>
      <div className='class-as-compact-content'>
        <h4 className='class-as-compact-name'>
          {highlightText(systemName, searchTerm)}
        </h4>
        <p className='class-as-compact-class'>
          {highlightText(systemClass, searchTerm)}
        </p>
        {objectType && (
          <p className='class-as-compact-object-type'>
            {highlightText(objectType, searchTerm)}
          </p>
        )}
        <p className='class-as-compact-address'>
          {highlightText(address, searchTerm)}
        </p>
        {subdivisionName && (
          <span className='class-as-compact-subdivision'>
            {highlightText(subdivisionName, searchTerm)}
          </span>
        )}
      </div>
      <div className='class-as-compact-arrow'>›</div>
    </div>
  );
}
