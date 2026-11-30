import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  DEFAULT_DOCUMENT_SETTINGS,
  DocumentSettings,
} from '../utils/documentSettings';

interface DocumentSettingsContextValue {
  settings: DocumentSettings;
  isLoading: boolean;
  loadError: string;
  saveSettings: (settings: DocumentSettings) => Promise<void>;
}

const DocumentSettingsContext =
  createContext<DocumentSettingsContextValue | null>(null);

export function DocumentSettingsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, setSettings] = useState(DEFAULT_DOCUMENT_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let cancelled = false;

    const loadSettings = async () => {
      try {
        const response = await fetch('/api/settings/document-defaults');
        if (!response.ok) {
          throw new Error(`Помилка HTTP ${response.status}`);
        }
        const savedSettings: DocumentSettings = await response.json();
        if (!cancelled) {
          setSettings(savedSettings);
          setLoadError('');
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(
            `Не вдалося завантажити налаштування документів: ${
              (error as Error).message
            }`,
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void loadSettings();
    return () => {
      cancelled = true;
    };
  }, []);

  const saveSettings = useCallback(async (nextSettings: DocumentSettings) => {
    const response = await fetch('/api/settings/document-defaults', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nextSettings),
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || `Помилка HTTP ${response.status}`);
    }

    setSettings(result);
    setLoadError('');
  }, []);

  const value = useMemo(
    () => ({ settings, isLoading, loadError, saveSettings }),
    [settings, isLoading, loadError, saveSettings],
  );

  return (
    <DocumentSettingsContext.Provider value={value}>
      {children}
    </DocumentSettingsContext.Provider>
  );
}

export function useDocumentSettings() {
  const context = useContext(DocumentSettingsContext);
  if (!context) {
    throw new Error(
      'useDocumentSettings must be used within DocumentSettingsProvider',
    );
  }
  return context;
}
