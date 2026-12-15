import React, { useState, useEffect } from 'react';
import './styles/App.css';
import PersonnelTab from './components/tabs/PersonnelTab';
import ClassASTab from './components/tabs/ClassASTab';
import ServicePremisesTab from './components/tabs/ServicePremisesTab';
import KRTTab from './components/tabs/KRTTab';
import KtziTab from './components/tabs/KtziTab';
import IKSTab from './components/tabs/IKSTab';
import ProtectionMeansTab from './components/tabs/ProtectionMeansTab';
import SearchControlEquipmentTab from './components/tabs/SearchControlEquipmentTab';
import AntivirusTab from './components/tabs/AntivirusTab';
import TZICheckTab from './components/tabs/TZICheckTab';
import RadioMonitoringTab from './components/tabs/RadioMonitoringTab';
import GUNPResearchTab from './components/tabs/GUNPResearchTab';
import NPUResearchTab from './components/tabs/NPUResearchTab';
import DocumentsTab from './components/tabs/DocumentsTab';
import ExpirationMonitoringTab from './components/tabs/ExpirationMonitoringTab';
import OidInformationTab from './components/tabs/OidInformationTab';
import ReportsTab from './components/tabs/ReportsTab';
import DocumentSettingsTab from './components/tabs/DocumentSettingsTab';
import LicenseTermsTab from './components/tabs/LicenseTermsTab';
import ComputerIcon from './components/icons/ComputerIcon';
import CopierIcon from './components/icons/CopierIcon';
import {
  DocumentSettingsProvider,
  useDocumentSettings,
} from './context/DocumentSettingsContext';

interface Tab {
  id: string;
  label: string;
  icon: string | React.FC<{ size?: number; color?: string }>;
  component: React.ComponentType<{
    expandedItemId?: number | null;
    onExpandedItemChange?: (id: number | null) => void;
  }>;
  color: string;
}

const TABS: Tab[] = [
  {
    id: 'expiration-monitoring',
    label: 'Моніторинг термінів',
    icon: '⏰',
    component: ExpirationMonitoringTab,
    color: '#e67e22',
  },
  {
    id: 'personnel',
    label: 'Особовий склад',
    icon: '👥',
    component: PersonnelTab,
    color: '#667eea',
  },
  {
    id: 'class-a',
    label: 'АС',
    icon: ComputerIcon,
    component: ClassASTab,
    color: '#764ba2',
  },
  {
    id: 'service-premises',
    label: 'Службові приміщення',
    icon: '🏠',
    component: ServicePremisesTab,
    color: '#f093fb',
  },
  {
    id: 'krt',
    label: 'КРТ',
    icon: CopierIcon,
    component: KRTTab,
    color: '#667eea',
  },
  {
    id: 'ktzi',
    label: 'КТЗІ',
    icon: '📋',
    component: KtziTab,
    color: '#5b7caa',
  },
  {
    id: 'iks',
    label: 'ІКС',
    icon: '🌐',
    component: IKSTab,
    color: '#fa709a',
  },
  {
    id: 'tzi-tools',
    label: 'Засоби ТЗІ',
    icon: '🛡️',
    component: ProtectionMeansTab,
    color: '#fee140',
  },
  {
    id: 'search-control',
    label: 'Вимірювальна та пошукова техніка',
    icon: '🔍',
    component: SearchControlEquipmentTab,
    color: '#30b0c0',
  },
  {
    id: 'antivirus',
    label: 'Антивірусне ПЗ',
    icon: '🦠',
    component: AntivirusTab,
    color: '#a8edea',
  },
  {
    id: 'tzi-check',
    label: 'Перевірки ТЗІ',
    icon: '✓',
    component: TZICheckTab,
    color: '#fed6e3',
  },
  {
    id: 'radio-monitoring',
    label: 'Радіомоніторинг',
    icon: '📻',
    component: RadioMonitoringTab,
    color: '#ff6348',
  },
  {
    id: 'gunp-research',
    label: 'Дослідження ГУНП',
    icon: '🔬',
    component: GUNPResearchTab,
    color: '#74b9ff',
  },
  {
    id: 'npu-research',
    label: 'Дослідження НПУ',
    icon: '⚗️',
    component: NPUResearchTab,
    color: '#81ecec',
  },
  {
    id: 'documents',
    label: 'Документи',
    icon: '📄',
    component: DocumentsTab,
    color: '#dfe6e9',
  },
  {
    id: 'oid-information',
    label: 'Відомості про ОІД',
    icon: '📊',
    component: OidInformationTab,
    color: '#0984e3',
  },
  {
    id: 'reports',
    label: 'Майстер звітів',
    icon: '🧩',
    component: ReportsTab,
    color: '#667eea',
  },
  {
    id: 'document-settings',
    label: 'Налаштування',
    icon: '⚙️',
    component: DocumentSettingsTab,
    color: '#667eea',
  },
  {
    id: 'license-terms',
    label: 'Ліцензійні умови',
    icon: '📜',
    component: LicenseTermsTab,
    color: '#667eea',
  },
];

const TABS_WITH_PERSISTED_EXPANDED_CARDS = new Set([
  'class-a',
  'service-premises',
  'krt',
  'ktzi',
  'iks',
]);

const renderIcon = (
  icon: string | React.FC<{ size?: number; color?: string }>,
  color?: string,
  size: number = 20,
) => {
  if (typeof icon === 'string') {
    return icon;
  }
  const IconComponent = icon;
  return <IconComponent size={size} color={color} />;
};

function AppContent() {
  const { loadError } = useDocumentSettings();
  const [currentTab, setCurrentTab] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [expandedItemId, setExpandedItemId] = useState<number | null>(null);
  const [expandedItemIds, setExpandedItemIds] = useState<
    Record<string, number | null>
  >({});

  // Handle hash navigation
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.slice(1); // Remove '#'
      if (!hash) return;

      // Parse hash format: "tabId" or "tabId:itemId"
      const [tabId, itemIdStr] = hash.split(':');
      const itemId = itemIdStr ? parseInt(itemIdStr, 10) : null;

      // Find tab index by tabId
      const tabIndex = TABS.findIndex((tab) => tab.id === tabId);
      if (tabIndex !== -1) {
        setCurrentTab(tabIndex);
        setExpandedItemId(itemId);
        if (TABS_WITH_PERSISTED_EXPANDED_CARDS.has(tabId)) {
          setExpandedItemIds((current) => ({ ...current, [tabId]: itemId }));
        }

        // The list scrolls to the expanded card after it has rendered.
        // Keep the previous behavior for hash navigation without an item.
        if (itemId === null) {
          setTimeout(() => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }, 100);
        }
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('app:navigate', handleHashChange);
    // Handle initial hash on page load
    handleHashChange();

    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('app:navigate', handleHashChange);
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 300);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  const CurrentComponent = TABS[currentTab].component;
  const currentTabData = TABS[currentTab];
  const persistsExpandedCard =
    TABS_WITH_PERSISTED_EXPANDED_CARDS.has(currentTabData.id);

  return (
    <div className='app'>
      <header
        className='app-header'
        style={{
          background: `linear-gradient(135deg, #667eea 0%, #667eedd 100%)`,
        }}
      >
        {/* Left emblem - National Police of Ukraine */}
        <div className='header-emblem header-emblem-left'>
          <img
            src='/npu.png'
            alt='Емблема Національної поліції України'
            className='emblem-image'
          />
        </div>

        {/* Center content */}
        <div className='header-content'>
          <h1>Інформаційно-пошукова система "Вазон"</h1>
          <p className='subtitle'>Технічний захист інформації</p>
        </div>

        {/* Right vase decoration */}
        <div className='header-emblem header-emblem-right'>
          <img
            src='/vazon.png'
            alt='Горщик із рослиною Юкка'
            className='emblem-image'
          />
        </div>

        <button
          className='menu-toggle'
          onClick={() => setSidebarOpen(!sidebarOpen)}
        >
          ☰
        </button>
      </header>

      {loadError && (
        <div className='document-settings-global-error' role='alert'>
          {loadError}
        </div>
      )}

      <div className='tabs-container'>
        <div className={`tabs-list ${sidebarOpen ? 'open' : 'closed'}`}>
          {TABS.map((tab, index) => (
            <button
              key={tab.id}
              className={`tab-button ${currentTab === index ? 'active' : ''}`}
              onClick={() => {
                setCurrentTab(index);
                if (window.innerWidth < 1024) setSidebarOpen(false);
              }}
              style={{
                borderColor: currentTab === index ? tab.color : 'transparent',
                color: currentTab === index ? tab.color : '#666',
              }}
              title={tab.label}
            >
              <span className='tab-icon'>
                {renderIcon(
                  tab.icon,
                  currentTab === index ? tab.color : '#666',
                  20,
                )}
              </span>
              <span className='tab-label'>{tab.label}</span>
              <span className='tab-number'>{index + 1}</span>
            </button>
          ))}
        </div>
      </div>

      <main className='tab-content'>
        <div className='tab-header'>
          <h2>
            {renderIcon(currentTabData.icon, currentTabData.color, 28)}{' '}
            {currentTabData.label}
          </h2>
        </div>
        <CurrentComponent
          expandedItemId={
            persistsExpandedCard
              ? expandedItemIds[currentTabData.id] ?? null
              : expandedItemId
          }
          onExpandedItemChange={
            persistsExpandedCard
              ? (id) =>
                  setExpandedItemIds((current) => ({
                    ...current,
                    [currentTabData.id]: id,
                  }))
              : undefined
          }
        />
      </main>

      {showScrollTop && (
        <button
          className='scroll-to-top'
          onClick={scrollToTop}
          title='Вгору'
          aria-label='Повернутися у верхню частину сторінки'
        >
          ↑
        </button>
      )}
    </div>
  );
}

function App() {
  return (
    <DocumentSettingsProvider>
      <AppContent />
    </DocumentSettingsProvider>
  );
}

export default App;
