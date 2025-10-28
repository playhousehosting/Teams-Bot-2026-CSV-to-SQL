import { parseCSV, generateCreateTable, generateInserts } from './csvParser';
import { detectRelationships, generateForeignKeySQL, generateSampleJoins, TableData } from './relationshipDetector';
import { generateCompleteWorkingSchema } from './schemaGenerator';

/**
 * Batch processor for multiple CSV files
 * Handles related tables with automatic relationship detection
 */

export interface BatchProcessingOptions {
  dialect?: 'sqlserver' | 'mysql' | 'postgresql' | 'sqlite';
  detectRelationships?: boolean;
  generateJoins?: boolean;
  createDatabase?: boolean;
  databaseName?: string;
}

export interface BatchResult {
  success: boolean;
  databaseName: string;
  tables: TableProcessingResult[];
  relationships: any[];
  completeScript: string;
  summary: string;
  executionOrder: string[];
}

export interface TableProcessingResult {
  tableName: string;
  fileName: string;
  rowCount: number;
  columnCount: number;
  createTableSQL: string;
  insertsSQL: string;
  primaryKey?: string;
  success: boolean;
  error?: string;
}

/**
 * Process multiple CSV files together
 */
export async function processBatch(
  files: Array<{ name: string; content: string }>,
  options: BatchProcessingOptions = {}
): Promise<BatchResult> {
  const {
    dialect = 'sqlserver',
    detectRelationships: shouldDetectRelationships = true,
    generateJoins: shouldGenerateJoins = true,
    createDatabase: shouldCreateDatabase = true,
    databaseName = 'ImportedDatabase'
  } = options;
  
  const tables: TableProcessingResult[] = [];
  const tableDatas: TableData[] = [];
  
  // Process each file
  for (const file of files) {
    try {
      const tableName = sanitizeTableName(file.name);
      const parsed = parseCSV(file.content);
      
      const createTableSQL = generateCreateTable(parsed, { tableName, dialect });
      const insertsSQL = generateInserts(parsed, { tableName, dialect });
      
      const tableResult: TableProcessingResult = {
        tableName,
        fileName: file.name,
        rowCount: parsed.rows.length,
        columnCount: parsed.headers.length,
        createTableSQL,
        insertsSQL,
        success: true
      };
      
      tables.push(tableResult);
      tableDatas.push({
        name: tableName,
        parsed
      });
      
    } catch (error) {
      tables.push({
        tableName: sanitizeTableName(file.name),
        fileName: file.name,
        rowCount: 0,
        columnCount: 0,
        createTableSQL: '',
        insertsSQL: '',
        success: false,
        error: error instanceof Error ? error.message : String(error)
      });
    }
  }
  
  // Detect relationships
  let relationships: any[] = [];
  let relationshipSQL = '';
  let joinSQL = '';
  
  if (shouldDetectRelationships && tableDatas.length > 1) {
    const relationshipAnalysis = detectRelationships(tableDatas);
    relationships = relationshipAnalysis.relationships;
    
    if (relationships.length > 0) {
      relationshipSQL = generateForeignKeySQL(relationships, dialect);
      
      if (shouldGenerateJoins) {
        joinSQL = generateSampleJoins(tableDatas, relationships, dialect);
      }
    }
  }
  
  // Generate complete script
  const completeScript = generateBatchScript(
    databaseName,
    tables,
    relationshipSQL,
    joinSQL,
    dialect,
    shouldCreateDatabase
  );
  
  // Determine execution order (respect foreign keys)
  const executionOrder = determineExecutionOrder(tables, relationships);
  
  // Generate summary
  const summary = generateBatchSummary(tables, relationships);
  
  return {
    success: tables.every(t => t.success),
    databaseName,
    tables,
    relationships,
    completeScript,
    summary,
    executionOrder
  };
}

/**
 * Sanitize filename to valid table name
 */
function sanitizeTableName(filename: string): string {
  // Remove extension
  let name = filename.replace(/\.csv$/i, '');
  
  // Replace invalid characters with underscore
  name = name.replace(/[^a-zA-Z0-9_]/g, '_');
  
  // Ensure it starts with a letter
  if (!/^[a-zA-Z]/.test(name)) {
    name = 'Table_' + name;
  }
  
  // Title case
  name = name.split('_').map(part =>
    part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()
  ).join('_');
  
  return name;
}

/**
 * Generate complete batch script
 */
function generateBatchScript(
  databaseName: string,
  tables: TableProcessingResult[],
  relationshipSQL: string,
  joinSQL: string,
  dialect: string,
  createDatabase: boolean
): string {
  let script = '';
  
  // Header
  script += `-- =====================================================\n`;
  script += `-- Multi-Table Database Import Script\n`;
  script += `-- Database: ${databaseName}\n`;
  script += `-- Tables: ${tables.length}\n`;
  script += `-- Generated: ${new Date().toISOString()}\n`;
  script += `-- Dialect: ${dialect.toUpperCase()}\n`;
  script += `-- =====================================================\n\n`;
  
  // Create database
  if (createDatabase) {
    if (dialect === 'sqlserver') {
      script += `-- Create database\n`;
      script += `IF NOT EXISTS (SELECT * FROM sys.databases WHERE name = '${databaseName}')\n`;
      script += `BEGIN\n`;
      script += `  CREATE DATABASE ${databaseName};\n`;
      script += `END\n`;
      script += `GO\n\n`;
      script += `USE ${databaseName};\n`;
      script += `GO\n\n`;
    } else if (dialect === 'mysql') {
      script += `-- Create database\n`;
      script += `CREATE DATABASE IF NOT EXISTS ${databaseName};\n`;
      script += `USE ${databaseName};\n\n`;
    } else if (dialect === 'postgresql') {
      script += `-- Create database\n`;
      script += `-- Run this separately: CREATE DATABASE ${databaseName};\n`;
      script += `\\c ${databaseName}\n\n`;
    }
  }
  
  // Drop tables (in reverse order for FK constraints)
  script += `-- =====================================================\n`;
  script += `-- Drop existing tables (if any)\n`;
  script += `-- =====================================================\n\n`;
  
  for (const table of [...tables].reverse()) {
    if (table.success) {
      script += `DROP TABLE IF EXISTS ${table.tableName};\n`;
    }
  }
  script += `\n`;
  
  // Create tables
  script += `-- =====================================================\n`;
  script += `-- Create tables\n`;
  script += `-- =====================================================\n\n`;
  
  for (const table of tables) {
    if (table.success) {
      script += `-- Table: ${table.tableName} (from ${table.fileName})\n`;
      script += `-- Rows: ${table.rowCount}, Columns: ${table.columnCount}\n`;
      script += table.createTableSQL;
      script += `\n\n`;
    }
  }
  
  // Add foreign keys
  if (relationshipSQL) {
    script += `-- =====================================================\n`;
    script += `-- Add foreign key constraints\n`;
    script += `-- =====================================================\n`;
    script += relationshipSQL;
    script += `\n`;
  }
  
  // Insert data
  script += `-- =====================================================\n`;
  script += `-- Insert data\n`;
  script += `-- =====================================================\n\n`;
  
  for (const table of tables) {
    if (table.success) {
      script += `-- Inserting data into ${table.tableName}\n`;
      script += table.insertsSQL;
      script += `\n\n`;
    }
  }
  
  // Verification queries
  script += `-- =====================================================\n`;
  script += `-- Verification queries\n`;
  script += `-- =====================================================\n\n`;
  
  for (const table of tables) {
    if (table.success) {
      script += `-- Verify ${table.tableName}\n`;
      script += `SELECT COUNT(*) AS RowCount FROM ${table.tableName};\n`;
      script += `SELECT TOP 5 * FROM ${table.tableName};\n\n`;
    }
  }
  
  // Sample joins
  if (joinSQL) {
    script += `-- =====================================================\n`;
    script += `-- Sample JOIN queries\n`;
    script += `-- =====================================================\n`;
    script += joinSQL;
  }
  
  return script;
}

/**
 * Determine execution order respecting foreign keys
 */
function determineExecutionOrder(
  tables: TableProcessingResult[],
  relationships: any[]
): string[] {
  const order: string[] = [];
  const remaining = new Set(tables.map(t => t.tableName));
  const dependencies = new Map<string, Set<string>>();
  
  // Build dependency graph
  for (const table of tables) {
    dependencies.set(table.tableName, new Set());
  }
  
  for (const rel of relationships) {
    // fromTable depends on toTable (must create toTable first)
    if (dependencies.has(rel.fromTable)) {
      dependencies.get(rel.fromTable)!.add(rel.toTable);
    }
  }
  
  // Topological sort
  let maxIterations = tables.length * 2;
  while (remaining.size > 0 && maxIterations > 0) {
    maxIterations--;
    
    // Find tables with no remaining dependencies
    for (const tableName of remaining) {
      const deps = dependencies.get(tableName)!;
      const unsatisfied = [...deps].filter(d => remaining.has(d));
      
      if (unsatisfied.length === 0) {
        order.push(tableName);
        remaining.delete(tableName);
      }
    }
  }
  
  // Add any remaining (circular dependencies or isolated tables)
  for (const tableName of remaining) {
    order.push(tableName);
  }
  
  return order;
}

/**
 * Generate batch processing summary
 */
function generateBatchSummary(tables: TableProcessingResult[], relationships: any[]): string {
  let summary = '📦 BATCH PROCESSING SUMMARY\n';
  summary += '='.repeat(60) + '\n\n';
  
  const successfulTables = tables.filter(t => t.success);
  const failedTables = tables.filter(t => !t.success);
  const totalRows = successfulTables.reduce((sum, t) => sum + t.rowCount, 0);
  const totalColumns = successfulTables.reduce((sum, t) => sum + t.columnCount, 0);
  
  summary += `📊 Statistics:\n`;
  summary += `  • Total files processed: ${tables.length}\n`;
  summary += `  • Successful: ${successfulTables.length}\n`;
  summary += `  • Failed: ${failedTables.length}\n`;
  summary += `  • Total rows: ${totalRows.toLocaleString()}\n`;
  summary += `  • Total columns: ${totalColumns}\n`;
  summary += `  • Relationships detected: ${relationships.length}\n\n`;
  
  summary += `📋 Tables:\n`;
  for (const table of tables) {
    const status = table.success ? '✅' : '❌';
    summary += `  ${status} ${table.tableName} (${table.rowCount} rows, ${table.columnCount} columns)\n`;
    if (table.error) {
      summary += `     Error: ${table.error}\n`;
    }
  }
  
  if (relationships.length > 0) {
    summary += `\n🔗 Detected Relationships:\n`;
    for (const rel of relationships) {
      summary += `  • ${rel.fromTable}.${rel.fromColumn} → ${rel.toTable}.${rel.toColumn}\n`;
      summary += `    Confidence: ${(rel.confidence * 100).toFixed(0)}%\n`;
    }
  }
  
  return summary;
}

/**
 * Validate batch processing input
 */
export function validateBatchInput(files: Array<{ name: string; content: string }>): {
  valid: boolean;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  if (files.length === 0) {
    errors.push('No files provided');
  }
  
  if (files.length > 20) {
    warnings.push(`Processing ${files.length} files may take a while`);
  }
  
  const tableNames = new Set<string>();
  for (const file of files) {
    const tableName = sanitizeTableName(file.name);
    if (tableNames.has(tableName)) {
      errors.push(`Duplicate table name after sanitization: ${tableName} (from ${file.name})`);
    }
    tableNames.add(tableName);
    
    if (file.content.length === 0) {
      errors.push(`File ${file.name} is empty`);
    }
    
    if (file.content.length > 10 * 1024 * 1024) {
      warnings.push(`File ${file.name} is large (${(file.content.length / 1024 / 1024).toFixed(2)}MB)`);
    }
  }
  
  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}
