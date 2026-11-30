import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

let server;
let ProtectionMeansModal;

before(async () => {
  server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
  ({ default: ProtectionMeansModal } = await server.ssrLoadModule(
    '/src/components/tabs/ProtectionMeansModal.tsx',
  ));
});

after(async () => {
  await server?.close();
});

const renderMean = (mean) =>
  renderToStaticMarkup(
    React.createElement(ProtectionMeansModal, {
      mean,
      onClose: () => {},
      onNavigate: () => {},
    }),
  );

describe('protection mean details', () => {
  it('shows KTZI details and actions without the obsolete assignment list', () => {
    const html = renderMean({
      id: '42',
      name: 'Фільтр',
      category: 'Фільтр електроживлення',
      status: 'installed',
      objectType: 'KTZI',
      objectId: '123',
      objectName: 'КТЗІ',
      ktziId: 123,
      ktziAddress: 'Тестова адреса',
      ktziPremisesNumber: '10',
      ktziSubdivisionName: 'Підрозділ',
      departmentType: 'apparatus',
    });
    assert.match(html, /Встановлено на КТЗІ/);
    assert.match(html, /Тестова адреса/);
    assert.match(html, /Перейти до.*КТЗІ/);
    assert.match(html, /Повернути на склад/);
    assert.doesNotMatch(html, /Засіб прив’язаний на рівні КТЗІ|Об’єкти \(/);
  });

  it('shows one AS or IKS location and keeps its navigation action', () => {
    for (const [objectType, label] of [['AS', 'АС'], ['IKS', 'ІКС']]) {
      const html = renderMean({
        id: `${objectType}-5-kzz`,
        name: 'КЗЗ',
        category: 'КЗЗ від НСД',
        status: 'installed',
        objectType,
        objectId: '5',
        objectName: `Тестовий об'єкт ${label}`,
        departmentType: 'apparatus',
      });
      assert.match(html, /Встановлено на об&#x27;єкті/);
      assert.match(html, new RegExp(`Перейти до.*${label}`));
      assert.doesNotMatch(html, /Об’єкти \(|Повернути на склад/);
      assert.equal((html.match(/Тестовий об&#x27;єкт/g) || []).length, 1);
    }
  });

  it('does not show installation actions for a warehouse item', () => {
    const html = renderMean({
      id: '7',
      name: 'На складі',
      category: 'Інші вироби',
      status: 'in_stock',
      departmentType: 'in_warehouse',
    });
    assert.doesNotMatch(html, /Встановлено на КТЗІ|Встановлено на об&#x27;єкті|Перейти до|Повернути на склад/);
    assert.match(html, /Редагувати/);
  });
});
