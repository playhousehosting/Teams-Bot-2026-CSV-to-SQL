import Papa from 'papaparse';

export interface ColumnInfo {
  name: string;
  type: string;
  nullable: boolean;
  maxLength?: number;
}

export interface ParsedCSV {
  headers: string[];
  rows: string[][];
  columnInfo: ColumnInfo[];
}

export interface SQLGenerationOptions {
  tableName: string;
  dialect?: 'sqlserver' | 'mysql' | 'postgresql' | 'sqlite';
  includePrimaryKey?: boolean;
  batchSize?: number;
  schemaName?: string;
}

/**
 * Parse CSV data and return structured information
 */
export function parseCSV(csvData: string): ParsedCSV {
  const result = Papa.parse(csvData, {
    header: false,
    skipEmptyLines: true,
    trimHeaders: true,
    transform: (value) => value.trim(),
  });

  if (result.errors.length > 0) {
    throw new Error(`CSV parsing error: ${result.errors[0].message}`);
  }

  const data = result.data as string[][];
  
  if (data.length === 0) {
    throw new Error('CSV data is empty');
  }

  const headers = data[0];
  const rows = data.slice(1);

  // Analyze columns to infer types
  const columnInfo = analyzeColumns(headers, rows);

  return {
    headers,
    rows,
    columnInfo,
  };
}

/**
 * Analyze columns to infer SQL data types
 */
function analyzeColumns(headers: string[], rows: string[][]): ColumnInfo[] {
  return headers.map((header, index) => {
    const columnValues = rows.map(row => row[index] || '');
    return inferColumnType(header, columnValues);
  });
}

/**
 * Infer SQL data type from column values
 */
function inferColumnType(columnName: string, values: string[]): ColumnInfo {
  let hasNull = false;
  let maxLength = 0;
  let allIntegers = true;
  let allDecimals = true;
  let allDates = true;
  let allBooleans = true;

  const nonEmptyValues = values.filter(v => v && v.trim() !== '');
  hasNull = nonEmptyValues.length < values.length;

  if (nonEmptyValues.length === 0) {
    return {
      name: sanitizeColumnName(columnName),
      type: 'NVARCHAR(255)',
      nullable: true,
    };
  }

  for (const value of nonEmptyValues) {
    maxLength = Math.max(maxLength, value.length);

    // Check integer
    if (allIntegers && !/^-?\d+$/.test(value)) {
      allIntegers = false;
    }

    // Check decimal
    if (allDecimals && !/^-?\d+\.?\d*$/.test(value)) {
      allDecimals = false;
    }

    // Check date
    if (allDates && !isValidDate(value)) {
      allDates = false;
    }

    // Check boolean
    if (allBooleans && !['true', 'false', '1', '0', 'yes', 'no'].includes(value.toLowerCase())) {
      allBooleans = false;
    }
  }

  let type = 'NVARCHAR(255)';

  if (allBooleans) {
    type = 'BIT';
  } else if (allIntegers) {
    const maxValue = Math.max(...nonEmptyValues.map(v => Math.abs(parseInt(v, 10))));
    if (maxValue <= 127) {
      type = 'TINYINT';
    } else if (maxValue <= 32767) {
      type = 'SMALLINT';
    } else if (maxValue <= 2147483647) {
      type = 'INT';
    } else {
      type = 'BIGINT';
    }
  } else if (allDecimals) {
    type = 'DECIMAL(18, 2)';
  } else if (allDates) {
    type = 'DATE';
  } else {
    // String type
    if (maxLength <= 50) {
      type = `NVARCHAR(${Math.max(50, maxLength + 10)})`;
    } else if (maxLength <= 255) {
      type = `NVARCHAR(${maxLength + 50})`;
    } else if (maxLength <= 4000) {
      type = `NVARCHAR(${Math.min(4000, maxLength + 100)})`;
    } else {
      type = 'NVARCHAR(MAX)';
    }
  }

  return {
    name: sanitizeColumnName(columnName),
    type,
    nullable: hasNull,
    maxLength,
  };
}

/**
 * Check if a string is a valid date
 */
function isValidDate(dateString: string): boolean {
  const date = new Date(dateString);
  return !isNaN(date.getTime()) && dateString.length >= 8;
}

/**
 * Sanitize column name for SQL
 */
function sanitizeColumnName(name: string): string {
  // Remove special characters and replace spaces with underscores
  return name
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, '_')
    .replace(/^_+|_+$/g, '')
    .substring(0, 128) || 'Column';
}

/**
 * Generate CREATE TABLE statement
 */
export function generateCreateTable(parsed: ParsedCSV, options: SQLGenerationOptions): string {
  const { tableName, dialect = 'sqlserver', includePrimaryKey = true, schemaName } = options;
  
  const fullTableName = schemaName ? `${schemaName}.${tableName}` : tableName;
  let sql = `-- Create table for ${tableName}\n`;
  
  if (dialect === 'sqlserver') {
    sql += `IF OBJECT_ID('${fullTableName}', 'U') IS NOT NULL\n`;
    sql += `  DROP TABLE ${fullTableName};\n`;
    sql += `GO\n\n`;
  }

  sql += `CREATE TABLE ${fullTableName} (\n`;

  // Add ID column if primary key is requested
  if (includePrimaryKey) {
    if (dialect === 'sqlserver') {
      sql += `  Id INT IDENTITY(1,1) PRIMARY KEY,\n`;
    } else if (dialect === 'mysql') {
      sql += `  id INT AUTO_INCREMENT PRIMARY KEY,\n`;
    } else if (dialect === 'postgresql') {
      sql += `  id SERIAL PRIMARY KEY,\n`;
    } else if (dialect === 'sqlite') {
      sql += `  id INTEGER PRIMARY KEY AUTOINCREMENT,\n`;
    }
  }

  // Add columns
  parsed.columnInfo.forEach((col, index) => {
    const notNull = col.nullable ? '' : ' NOT NULL';
    const comma = index < parsed.columnInfo.length - 1 ? ',' : '';
    sql += `  ${col.name} ${col.type}${notNull}${comma}\n`;
  });

  sql += `);\n`;

  if (dialect === 'sqlserver') {
    sql += `GO\n`;
  }

  return sql;
}

/**
 * Generate INSERT statements
 */
export function generateInserts(parsed: ParsedCSV, options: SQLGenerationOptions): string {
  const { tableName, dialect = 'sqlserver', batchSize = 100, schemaName } = options;
  
  const fullTableName = schemaName ? `${schemaName}.${tableName}` : tableName;
  const columnNames = parsed.columnInfo.map(col => col.name).join(', ');
  
  let sql = `\n-- Insert data into ${tableName}\n`;

  if (parsed.rows.length === 0) {
    sql += `-- No data to insert\n`;
    return sql;
  }

  // Generate batched inserts
  for (let i = 0; i < parsed.rows.length; i += batchSize) {
    const batch = parsed.rows.slice(i, i + batchSize);
    
    if (dialect === 'sqlserver' && batch.length > 1) {
      // Use multi-row INSERT for SQL Server
      sql += `INSERT INTO ${fullTableName} (${columnNames})\nVALUES\n`;
      batch.forEach((row, index) => {
        const values = row.map((val, colIndex) => formatValue(val, parsed.columnInfo[colIndex], dialect));
        const comma = index < batch.length - 1 ? ',' : ';';
        sql += `  (${values.join(', ')})${comma}\n`;
      });
      sql += `GO\n\n`;
    } else {
      // Individual INSERT statements
      batch.forEach(row => {
        const values = row.map((val, colIndex) => formatValue(val, parsed.columnInfo[colIndex], dialect));
        sql += `INSERT INTO ${fullTableName} (${columnNames}) VALUES (${values.join(', ')});\n`;
      });
      if (dialect === 'sqlserver') {
        sql += `GO\n\n`;
      }
    }
  }

  return sql;
}

/**
 * Format a value for SQL insertion
 */
function formatValue(value: string, columnInfo: ColumnInfo, dialect: string): string {
  if (!value || value.trim() === '') {
    return 'NULL';
  }

  const trimmedValue = value.trim();

  // Boolean values
  if (columnInfo.type === 'BIT' || columnInfo.type === 'BOOLEAN') {
    if (['true', '1', 'yes'].includes(trimmedValue.toLowerCase())) {
      return dialect === 'sqlserver' ? '1' : 'TRUE';
    } else {
      return dialect === 'sqlserver' ? '0' : 'FALSE';
    }
  }

  // Numeric values
  if (columnInfo.type.includes('INT') || 
      columnInfo.type.includes('DECIMAL') || 
      columnInfo.type.includes('NUMERIC') ||
      columnInfo.type.includes('FLOAT') ||
      columnInfo.type.includes('REAL')) {
    return trimmedValue;
  }

  // String and date values - escape single quotes
  const escapedValue = trimmedValue.replace(/'/g, "''");
  return `'${escapedValue}'`;
}

/**
 * Generate complete SQL script
 */
export function generateCompleteSQL(csvData: string, options: SQLGenerationOptions): string {
  const parsed = parseCSV(csvData);
  
  let sql = `/*\n`;
  sql += `  CSV to SQL Conversion\n`;
  sql += `  Table: ${options.tableName}\n`;
  sql += `  Dialect: ${options.dialect || 'sqlserver'}\n`;
  sql += `  Rows: ${parsed.rows.length}\n`;
  sql += `  Generated: ${new Date().toISOString()}\n`;
  sql += `*/\n\n`;

  sql += generateCreateTable(parsed, options);
  sql += generateInserts(parsed, options);

  return sql;
}
