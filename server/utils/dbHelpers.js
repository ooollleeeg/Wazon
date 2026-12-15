import { db } from '../database.js';

const getObjectDisplayName = (data) => {
  return (
    data.systemName ||
    data.subdivisionName ||
    data.serviceName ||
    data.premisesNumber ||
    data.systemClass ||
    'об’єкт'
  );
};

const isProtectionMeansTable = (nestedKey, nestedConfig) => {
  return (
    nestedKey === 'protectionMeans' ||
    nestedConfig?.table?.toString().toLowerCase().endsWith('_protection_means')
  );
};

const findExistingProtectionMeans = (
  categoryId,
  serialNumber,
  excludeInventoryId = null,
  excludeKtziMeanId = null,
  excludeKzzObject = null,
) => {
  return new Promise((resolve, reject) => {
    // Duplicate check: categoryId + serialNumber must both match
    // Empty serial number is NOT a match (multiple items can have empty S/N)
    const trimmedSerial = (serialNumber || '').trim();

    if (!trimmedSerial) {
      return resolve([]);
    }

    // NOTE: Do NOT use .toLowerCase() for Cyrillic! JavaScript's toLowerCase() doesn't work properly with Ukrainian characters.
    // Instead, use COLLATE NOCASE in SQL for case-insensitive comparison
    const installedKzzQueries = Number(categoryId) === 8
      ? `
      UNION ALL
      SELECT 'AS' AS source, 'AS' AS objectType, a.id AS objectId,
        a.systemName AS objectName, a.subdivisionName,
        a.premisesNumber, a.address
      FROM class_a_systems a
      WHERE a.kzzName IS NOT NULL AND TRIM(a.kzzName) != ''
        AND COALESCE(a.kzzSerial, '') COLLATE NOCASE = ? COLLATE NOCASE
        ${excludeKzzObject?.objectType === 'AS' ? 'AND a.id != ?' : ''}
      UNION ALL
      SELECT 'IKS' AS source, 'IKS' AS objectType, i.id AS objectId,
        i.systemName AS objectName, i.subdivisionName,
        NULL AS premisesNumber, NULL AS address
      FROM iks i
      WHERE i.kzzName IS NOT NULL AND TRIM(i.kzzName) != ''
        AND COALESCE(i.kzzSerial, '') COLLATE NOCASE = ? COLLATE NOCASE
        ${excludeKzzObject?.objectType === 'IKS' ? 'AND i.id != ?' : ''}
      `
      : '';
    const sql = `
      SELECT 'KTZI' AS source, 'KTZI' AS objectType, pm.ktziId AS objectId,
        ('КТЗІ: ' || COALESCE(k.address, 'Без адреси') || ', каб. ' ||
          COALESCE(k.premisesNumber, '—')) AS objectName,
        k.subdivisionName, k.premisesNumber, k.address
      FROM protection_means pm
      JOIN ktzi k ON pm.ktziId = k.id
      WHERE pm.categoryId = ? AND COALESCE(pm.serialNumber, '') COLLATE NOCASE = ? COLLATE NOCASE
      ${excludeKtziMeanId ? 'AND pm.id != ?' : ''}
      UNION ALL
      SELECT 'Inventory' AS source, NULL AS objectType, NULL AS objectId,
        'На складі' AS objectName, NULL AS subdivisionName,
        NULL AS premisesNumber, NULL AS address
      FROM protection_means_inventory pi
      WHERE pi.categoryId = ? AND COALESCE(pi.serialNumber, '') COLLATE NOCASE = ? COLLATE NOCASE
      ${excludeInventoryId ? 'AND pi.id != ?' : ''}
      ${installedKzzQueries}
    `;

    const params = [categoryId, trimmedSerial];
    if (excludeKtziMeanId) params.push(excludeKtziMeanId);
    params.push(categoryId, trimmedSerial);

    if (excludeInventoryId) {
      params.push(excludeInventoryId);
    }
    if (Number(categoryId) === 8) {
      params.push(trimmedSerial);
      if (excludeKzzObject?.objectType === 'AS') {
        params.push(excludeKzzObject.objectId);
      }
      params.push(trimmedSerial);
      if (excludeKzzObject?.objectType === 'IKS') {
        params.push(excludeKzzObject.objectId);
      }
    }

    db.all(sql, params, (err, rows) => {
      if (err) {
        console.error(`    ❌ SQL Error:`, err.message);
        return reject(err);
      }
      resolve(rows || []);
    });
  });
};

const getCategoryId = (item) => {
  if (item.categoryId) return Number(item.categoryId);
  const category = (item.category || item.toolType || '').toString().trim();
  const categoryIds = {
    'Генератор радіочастотного зашумлення': 1,
    'Фільтр електроживлення': 2,
    'Мережевий трансформатор': 3,
    'Генератор акустичного зашумлення': 4,
    Віброперетворювач: 5,
    'Акустичний випромінювач': 6,
    'Виріб типу "SRC-300"': 7,
    'КЗЗ від НСД': 8,
    'Інші вироби': 9,
  };
  return categoryIds[category] || null;
};

const getProtectionMeanSource = (tableName) => {
  const lower = tableName?.toString().toLowerCase();
  // Map main table names to source types
  if (lower === 'class_a_systems') return 'AS';
  if (lower === 'service_premises') return 'SP';
  if (lower === 'krt') return 'KRT';
  // Fallback for nested table names
  if (lower.includes('class_a_systems')) return 'AS';
  if (lower.includes('service_premises')) return 'SP';
  if (lower.includes('krt')) return 'KRT';
  return null;
};

const validateProtectionMeansAgainstExisting = async (
  nestedItems,
  objectName,
  currentSource,
  currentId,
) => {
  if (!Array.isArray(nestedItems)) {
    return { items: nestedItems, warnings: [] };
  }

  const acceptedItems = [];
  const warnings = [];
  const seen = new Set();

  for (const item of nestedItems) {
    if (!item || typeof item !== 'object') continue;

    const categoryId = getCategoryId(item);
    const serialNumber = (item.serialNumber || '').toString().trim();
    const identity =
      categoryId && serialNumber
        ? `${categoryId}|${serialNumber.toLocaleLowerCase('uk-UA')}`
        : null;

    if (identity && seen.has(identity)) {
      warnings.push({
        mean: item,
        locations: [{ source: currentSource, objectName }],
      });
      continue;
    }

    if (identity) seen.add(identity);
    if (!categoryId || !serialNumber) {
      acceptedItems.push(categoryId ? { ...item, categoryId } : item);
      continue;
    }

    const existing = await findExistingProtectionMeans(
      categoryId,
      serialNumber,
    );
    const otherLocations = existing.filter(
      (location) =>
        !(
          currentSource &&
          currentId &&
          location.source === currentSource &&
          Number(location.objectId) === Number(currentId)
        ),
    );

    if (otherLocations.length) {
      warnings.push({ mean: item, locations: otherLocations });
      continue;
    }
    acceptedItems.push({ ...item, categoryId });
  }

  return { items: acceptedItems, warnings };
};

/**
 * Получить все объекты из таблицы
 */
export const getAllObjects = (table, filters = {}) => {
  return new Promise((resolve, reject) => {
    const query = `SELECT * FROM ${table} ORDER BY id DESC`;
    db.all(query, (err, rows) => {
      if (err) reject(err);
      else resolve(rows || []);
    });
  });
};

/**
 * Получить один объект по ID
 */
export const getObjectById = (table, id) => {
  return new Promise((resolve, reject) => {
    const query = `SELECT * FROM ${table} WHERE id = ?`;
    db.get(query, [id], (err, row) => {
      if (err) reject(err);
      else resolve(row || null);
    });
  });
};

/**
 * Создать объект
 */
export const createObject = (table, data) => {
  return new Promise((resolve, reject) => {
    // ✅ ВИДАЛІТЬ id при вставці
    const mainData = { ...data };
    delete mainData.id;

    const fields = Object.keys(mainData);
    const placeholders = fields.map(() => '?').join(',');
    const columns = fields.join(',');
    const values = Object.values(mainData);

    const query = `INSERT INTO ${table} (${columns}) VALUES (${placeholders})`;

    db.run(query, values, function (err) {
      if (err) reject(new Error(err.message));
      else resolve({ id: this.lastID, ...mainData });
    });
  });
};

/**
 * Оновити об'єкт
 */
export const updateObject = (table, id, data) => {
  return new Promise((resolve, reject) => {
    // ✅ ВИДАЛІТЬ id з даних
    const updateData = { ...data };
    delete updateData.id;

    const fields = Object.keys(updateData);
    const setClause = fields.map((f) => `${f} = ?`).join(', ');
    const values = [...Object.values(updateData), id];

    const query = `UPDATE ${table} SET ${setClause}, updatedAt = CURRENT_TIMESTAMP WHERE id = ?`;

    db.run(query, values, function (err) {
      if (err) reject(new Error(err.message));
      else resolve({ id, ...updateData });
    });
  });
};

/**
 * Видалити об'єкт
 */
export const deleteObject = (table, id) => {
  return new Promise((resolve, reject) => {
    const query = `DELETE FROM ${table} WHERE id = ?`;
    db.run(query, [id], function (err) {
      if (err) reject(new Error(err.message));
      else resolve({ id, deleted: true });
    });
  });
};

/**
 * Отримати об'єкт зі всіма вкладеними даними
 */
export const getObjectWithNested = (config, id) => {
  return new Promise((resolve, reject) => {
    getObjectById(config.table, id)
      .then((mainRecord) => {
        if (!mainRecord) return resolve(null);

        const result = { ...mainRecord };

        if (!config.nestedTables) {
          return resolve(result);
        }

        const nestedKeys = Object.keys(config.nestedTables);
        if (nestedKeys.length === 0) return resolve(result);
        let completed = 0;

        nestedKeys.forEach((nestedKey) => {
          const nestedConfig = config.nestedTables[nestedKey];
          const foreignKeyName =
            config.foreignKeyName || `${config.table.slice(0, -1)}Id`;

          db.all(
            `SELECT * FROM ${nestedConfig.table} WHERE ${foreignKeyName} = ?`,
            [id],
            (err, rows) => {
              if (!err) {
                result[nestedKey] = rows || [];
              }
              completed++;
              if (completed === nestedKeys.length) {
                resolve(result);
              }
            },
          );
        });
      })
      .catch(reject);
  });
};

/**
 * Створити об'єкт зі всіма вкладеними даними
 */
export const createObjectWithNested = (config, data) => {
  return new Promise(async (resolve, reject) => {
    const { table, nestedTables, foreignKeyName } = config;
    const normalizedData = { ...data };
    const protectionMeanWarnings = [];
    const currentSource = getProtectionMeanSource(table);
    delete normalizedData.id;

    // ✅ ВИДАЛІТЬ id і вложені таблиці з основних даних
    const mainData = { ...data };
    delete mainData.id;
    const nestedKeys = Object.keys(nestedTables || {});
    nestedKeys.forEach((key) => delete mainData[key]);

    const fields = Object.keys(mainData);
    const placeholders = fields.map(() => '?').join(',');
    const columns = fields.join(',');
    const values = Object.values(mainData);
    const query = `INSERT INTO ${table} (${columns}) VALUES (${placeholders})`;

    const objectName = getObjectDisplayName(mainData);
    try {
      if (nestedTables && nestedKeys.length > 0) {
        for (const nestedKey of nestedKeys) {
          const nestedConfig = nestedTables[nestedKey];
          const nestedItems = normalizedData[nestedKey];
          if (
            isProtectionMeansTable(nestedKey, nestedConfig) &&
            Array.isArray(nestedItems)
          ) {
            const validation = await validateProtectionMeansAgainstExisting(
              nestedItems,
              objectName,
              currentSource,
              null,
            );
            normalizedData[nestedKey] = validation.items;
            protectionMeanWarnings.push(...validation.warnings);
          }
        }
      }
    } catch (validationError) {
      console.error(
        `❌ PRE-INSERT VALIDATION FAILED:`,
        validationError.message,
      );
      return reject(validationError);
    }

    db.run(query, values, async function (err) {
      if (err) {
        console.error(`❌ Insert error:`, err.message);
        return reject(new Error(err.message));
      }

      const id = this.lastID;
      try {
        // Зберігаємо вложені дані
        if (nestedTables && nestedKeys.length > 0) {
          for (const nestedKey of nestedKeys) {
            const nestedConfig = nestedTables[nestedKey];
            const nestedItems = normalizedData[nestedKey];

            if (nestedItems === undefined || nestedItems === null) continue;

            if (!Array.isArray(nestedItems)) {
              console.warn(`⚠️ ${nestedKey} is not an array, skipping`);
              continue;
            }

            if (nestedItems.length === 0) {
              continue;
            }

            for (const item of nestedItems) {
              if (!item || typeof item !== 'object') {
                console.warn(`⚠️ Invalid nested item in ${nestedKey}`, item);
                continue;
              }

              const nestedFields = Object.keys(item).filter(
                (f) => f !== 'id' && item[f] !== undefined && item[f] !== '',
              );

              if (nestedFields.length === 0) {
                console.warn(`⚠️ No valid fields in nested item`, item);
                continue;
              }

              const nestedValues = nestedFields.map((f) => {
                const val = item[f];
                if (val && typeof val === 'object') {
                  return JSON.stringify(val);
                }
                return val ?? null;
              });

              const allFields = [...nestedFields, foreignKeyName];
              const allValues = [...nestedValues, id];
              const nestedPlaceholders = allFields.map(() => '?').join(', ');
              const nestedQuery = `INSERT INTO ${nestedConfig.table} (${allFields.join(', ')}) VALUES (${nestedPlaceholders})`;

              await new Promise((resolveNested, rejectNested) => {
                db.run(nestedQuery, allValues, function (nestedErr) {
                  if (nestedErr) {
                    console.error(
                      `❌ Nested insert error (${nestedKey}):`,
                      nestedErr.message,
                    );
                    return rejectNested(nestedErr);
                  }
                  resolveNested();
                });
              });
            }
          }
        }

        resolve({
          id,
          ...normalizedData,
          protectionMeanWarnings,
          shareableProtectionMeans:
            currentSource === 'AS' || currentSource === 'KRT'
              ? normalizedData.protectionMeans || []
              : [],
        });
      } catch (nestedErr) {
        console.error(`❌ Nested error:`, nestedErr);
        reject(nestedErr);
      }
    });
  });
};

/**
 * Обновити объект со всеми вложенными данными
 */
export const updateObjectWithNested = (config, id, data) => {
  return new Promise(async (resolve, reject) => {
    const allNestedKeys = Object.keys(config.nestedTables || {});
    const nestedKeys = allNestedKeys.filter((key) =>
      Object.prototype.hasOwnProperty.call(data, key),
    );
    const mainData = { ...data };
    const normalizedData = { ...data };
    const protectionMeanWarnings = [];

    // ✅ ВИДАЛІТЬ id і вложені ключі
    delete mainData.id;
    allNestedKeys.forEach((key) => delete mainData[key]);

    const fields = Object.keys(mainData);
    const setClause = fields.map((f) => `${f} = ?`).join(', ');
    const values = [...Object.values(mainData), id];
    const query = fields.length
      ? `UPDATE ${config.table} SET ${setClause}, updatedAt = CURRENT_TIMESTAMP WHERE id = ?`
      : `UPDATE ${config.table} SET updatedAt = CURRENT_TIMESTAMP WHERE id = ?`;

    const objectName = getObjectDisplayName(mainData);
    const currentSource = getProtectionMeanSource(config.table);

    try {
      if (nestedKeys.length > 0) {
        for (const nestedKey of nestedKeys) {
          const nestedConfig = config.nestedTables[nestedKey];
          const nestedItems = normalizedData[nestedKey] || [];
          if (
            isProtectionMeansTable(nestedKey, nestedConfig) &&
            Array.isArray(nestedItems)
          ) {
            const validation = await validateProtectionMeansAgainstExisting(
              nestedItems,
              objectName,
              currentSource,
              id,
            );
            normalizedData[nestedKey] = validation.items;
            protectionMeanWarnings.push(...validation.warnings);
          }
        }
      }
    } catch (validationError) {
      console.error(
        `❌ PRE-UPDATE VALIDATION FAILED:`,
        validationError.message,
      );
      return reject(validationError);
    }

    db.run(query, values, function (err) {
      if (err) {
        console.error(`❌ Update error:`, err.message);
        return reject(new Error(err.message));
      }

      let result = { id, ...mainData };

      if (nestedKeys.length === 0) {
        return resolve(result);
      }

      let completed = 0;

      nestedKeys.forEach((nestedKey) => {
        const nestedConfig = config.nestedTables[nestedKey];
        const nestedItems = normalizedData[nestedKey] || [];
        const foreignKeyName =
          config.foreignKeyName || `${config.table.slice(0, -1)}Id`;

        db.run(
          `DELETE FROM ${nestedConfig.table} WHERE ${foreignKeyName} = ?`,
          [id],
          (delErr) => {
            if (delErr) {
              console.error(
                `❌ Delete nested error (${nestedKey}):`,
                delErr.message,
              );
            }

            result[nestedKey] = [];

            if (nestedItems.length === 0) {
              completed++;
              if (completed === nestedKeys.length) {
                resolve({
                  ...result,
                  protectionMeanWarnings,
                  shareableProtectionMeans:
                    currentSource === 'AS' || currentSource === 'KRT'
                      ? normalizedData.protectionMeans || []
                      : [],
                });
              }
              return;
            }

            let itemCompleted = 0;

            nestedItems.forEach((item) => {
              const nestedFields = Object.keys(item).filter(
                (f) => f !== 'id' && item[f] !== undefined,
              );
              const nestedValues = [
                ...nestedFields.map((f) => {
                  const val = item[f];
                  if (val && typeof val === 'object') {
                    return JSON.stringify(val);
                  }
                  return val ?? null;
                }),
                id,
              ];
              const nestedPlaceholders = nestedFields.map(() => '?').join(', ');
              const nestedQuery = `INSERT INTO ${nestedConfig.table} (${[...nestedFields, foreignKeyName].join(', ')}) VALUES (${nestedPlaceholders}, ?)`;

              db.run(nestedQuery, nestedValues, function (insertErr) {
                if (insertErr) {
                  console.error(
                    `❌ Insert nested error (${nestedKey}):`,
                    insertErr.message,
                  );
                } else {
                  result[nestedKey].push({ id: this.lastID, ...item });
                }
                itemCompleted++;
                if (itemCompleted === nestedItems.length) {
                  completed++;
                  if (completed === nestedKeys.length) {
                    resolve({
                      ...result,
                      protectionMeanWarnings,
                      shareableProtectionMeans:
                        currentSource === 'AS' || currentSource === 'KRT'
                          ? normalizedData.protectionMeans || []
                          : [],
                    });
                  }
                }
              });
            });
          },
        );
      });
    });
  });
};

/**
 * Удалити вложений елемент
 */
export const deleteNestedItem = (
  nestedTable,
  itemId,
  foreignKeyName,
  parentId,
) => {
  return new Promise((resolve, reject) => {
    const query = `DELETE FROM ${nestedTable} WHERE id = ? AND ${foreignKeyName} = ?`;
    db.run(query, [itemId, parentId], function (err) {
      if (err) reject(new Error(err.message));
      else resolve({ id: itemId, deleted: true });
    });
  });
};

/**
 * Перевірити дублікат засобу ТЗІ
 * Вход: categoryId, name, serialNumber
 * Выход: { isDuplicate: boolean, duplicateAt?: { source, objectName, objectId } }
 */
export const checkProtectionMeanDuplicate = async (
  categoryId,
  serialNumber,
  excludeInventoryId = null,
  excludeKtziMeanId = null,
  excludeKzzObject = null,
) => {
  try {
    const existing = await findExistingProtectionMeans(
      categoryId,
      serialNumber,
      excludeInventoryId,
      excludeKtziMeanId,
      excludeKzzObject,
    );
    const uniqueLocations = [
      ...new Map(
        existing.map((location) => [
          `${location.source}:${location.objectId ?? ''}`,
          location,
        ]),
      ).values(),
    ];
    if (uniqueLocations.length) {
      return {
        isDuplicate: true,
        duplicateAt: {
          ...uniqueLocations[0],
        },
        duplicateLocations: uniqueLocations,
      };
    }
    return { isDuplicate: false };
  } catch (err) {
    console.error('❌ Error checking duplicate:', err.message);
    throw err;
  }
};

export const validateKzzProtectionMean = async (
  mean,
  excludeKzzObject = null,
  excludeInventoryId = null,
) => {
  const category = String(mean?.category || 'КЗЗ від НСД').trim();
  if (category !== 'КЗЗ від НСД') {
    throw Object.assign(new Error('Невірна категорія КЗЗ від НСД'), {
      status: 400,
    });
  }

  const name = String(mean?.name || '').trim();
  if (!name) {
    throw Object.assign(new Error('Заповніть назву КЗЗ від НСД'), {
      status: 400,
    });
  }

  const serialNumber = String(mean?.serialNumber || '').trim();
  const duplicate = await checkProtectionMeanDuplicate(
    8,
    serialNumber,
    excludeInventoryId,
    null,
    excludeKzzObject,
  );
  if (duplicate.isDuplicate) {
    const locations = duplicate.duplicateLocations || [];
    const existingAt = locations
      .map((location) => location.objectName || 'невідомому об’єкті')
      .join(', ');
    throw Object.assign(
      new Error(
        `КЗЗ від НСД із серійним номером "${serialNumber}" вже обліковується: ${existingAt}`,
      ),
      {
        status: 409,
        duplicateLocations: locations,
      },
    );
  }

  return {
    category: 'КЗЗ від НСД',
    name,
    serialNumber,
    invertarNumber: '',
    releaseYear: String(mean?.releaseYear || '').trim(),
    manufacturerExploitationTerm: String(
      mean?.manufacturerExploitationTerm || '',
    ).trim(),
    certificateInfo: String(mean?.certificateInfo || '').trim(),
    notes: String(mean?.notes || '').trim(),
  };
};

export const getKzzProtectionMeanFromObject = (data) => ({
  category: 'КЗЗ від НСД',
  name: data.kzzName || '',
  serialNumber: data.kzzSerial || '',
  releaseYear: data.kzzExpertOpinionDate || '',
  manufacturerExploitationTerm: data.kzzManufacturerExploitationTerm || '',
  certificateInfo: data.kzzExpertOpinionNumber || '',
  notes: data.kzzNotes || '',
});

export const getKzzObjectFieldsFromProtectionMean = (mean) => ({
  kzzName: mean.name,
  kzzSerial: mean.serialNumber,
  kzzExpertOpinionDate: mean.releaseYear,
  kzzManufacturerExploitationTerm: mean.manufacturerExploitationTerm,
  kzzExpertOpinionNumber: mean.certificateInfo,
  kzzCategoryId: 8,
  kzzNotes: mean.notes,
});

/**
 * Отримати агреговані дані про антивіруса з обох таблиць (class_a_systems та iks)
 * Повертає масив об'єктів з інформацією про антивіруса та об'єкти, де він встановлений
 */
export const getAntivirusData = () => {
  return new Promise((resolve, reject) => {
    const query = `
      -- Дані з АС класу 1, 2, 3
      SELECT 
        'class_a_systems' AS sourceTable,
        id AS sourceId,
        systemClass,
        systemName,
        subdivisionName,
        subdivisionType,
        antivirus,
        antivirusOpinionNumber,
        antivirusOpinionDate,
        address
      FROM class_a_systems
      WHERE antivirus IS NOT NULL AND antivirus != ''
      
      UNION ALL
      
      -- Дані з ІКС
      SELECT 
        'iks' AS sourceTable,
        id AS sourceId,
        systemClass,
        systemName,
        subdivisionName,
        subdivisionType,
        antivirus,
        antivirusOpinionNumber,
        antivirusOpinionDate,
        NULL AS address
      FROM iks
      WHERE antivirus IS NOT NULL AND antivirus != ''
      
      ORDER BY antivirus ASC, systemClass ASC, subdivisionName ASC
    `;

    db.all(query, [], (err, rows) => {
      if (err) {
        console.error('❌ Error getting antivirus data:', err.message);
        reject(err);
      } else {
        resolve(rows || []);
      }
    });
  });
};

/**
 * Оновити експертний висновок антивіруса на всіх об'єктах, які його використовують
 * @param {string} antivirusName - назва антивіруса
 * @param {string} opinionNumber - новий номер експертного висновку
 * @param {string} opinionDate - нова дата експертного висновку
 */
export const updateAntivirusOnAllObjects = (
  antivirusName,
  opinionNumber,
  opinionDate,
) => {
  return new Promise((resolve, reject) => {
    if (!antivirusName) {
      return reject(new Error('Назва антивіруса не вказана'));
    }

    let completed = 0;
    const results = { classA: 0, iks: 0, errors: [] };

    // Оновити в class_a_systems
    const classAQuery = `
      UPDATE class_a_systems 
      SET antivirusOpinionNumber = ?, antivirusOpinionDate = ?, updatedAt = CURRENT_TIMESTAMP
      WHERE antivirus = ?
    `;

    db.run(
      classAQuery,
      [opinionNumber || null, opinionDate || null, antivirusName],
      function (err) {
        if (err) {
          console.error('❌ Error updating class_a_systems:', err.message);
          results.errors.push(`class_a_systems: ${err.message}`);
          results.classA = 0;
        } else {
          results.classA = this.changes;
        }

        completed++;
        if (completed === 2) {
          if (results.errors.length > 0) {
            console.error('⚠️ Partial update with errors:', results.errors);
            reject(new Error(results.errors.join('; ')));
          } else {
            resolve(results);
          }
        }
      },
    );

    // Оновити в iks
    const iksQuery = `
      UPDATE iks 
      SET antivirusOpinionNumber = ?, antivirusOpinionDate = ?, updatedAt = CURRENT_TIMESTAMP
      WHERE antivirus = ?
    `;

    db.run(
      iksQuery,
      [opinionNumber || null, opinionDate || null, antivirusName],
      function (err) {
        if (err) {
          console.error('❌ Error updating iks:', err.message);
          results.errors.push(`iks: ${err.message}`);
          results.iks = 0;
        } else {
          results.iks = this.changes;
        }

        completed++;
        if (completed === 2) {
          if (results.errors.length > 0) {
            console.error('⚠️ Partial update with errors:', results.errors);
            reject(new Error(results.errors.join('; ')));
          } else {
            resolve(results);
          }
        }
      },
    );
  });
};
