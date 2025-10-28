import { ParsedCSV, parseCSV, ColumnInfo } from './csvParser';

/**
 * Relationship detector for multiple CSV tables
 * Identifies foreign key relationships and generates proper constraints
 */

export interface TableRelationship {
  fromTable: string;
  fromColumn: string;
  toTable: string;
  toColumn: string;
  confidence: number; // 0-1
  reason: string;
  constraintName: string;
}

export interface RelationshipAnalysis {
  relationships: TableRelationship[];
  recommendations: string[];
  erDiagram: string;
}

export interface TableData {
  name: string;
  parsed: ParsedCSV;
  primaryKey?: string;
}

/**
 * Detect relationships between multiple tables
 */
export function detectRelationships(tables: TableData[]): RelationshipAnalysis {
  const relationships: TableRelationship[] = [];
  const recommendations: string[] = [];
  
  // First, identify primary keys if not already set
  for (const table of tables) {
    if (!table.primaryKey) {
      table.primaryKey = detectPrimaryKey(table.parsed, table.name);
    }
  }
  
  // Check each table pair for relationships
  for (let i = 0; i < tables.length; i++) {
    for (let j = 0; j < tables.length; j++) {
      if (i !== j) {
        const detectedRels = findRelationshipsBetweenTables(tables[i], tables[j]);
        relationships.push(...detectedRels);
      }
    }
  }
  
  // Generate recommendations
  if (relationships.length === 0 && tables.length > 1) {
    recommendations.push('No obvious relationships detected. Consider adding explicit ID columns.');
  }
  
  for (const rel of relationships) {
    if (rel.confidence < 0.7) {
      recommendations.push(`Low confidence relationship: ${rel.fromTable}.${rel.fromColumn} → ${rel.toTable}.${rel.toColumn} (verify manually)`);
    }
  }
  
  // Suggest missing indexes
  for (const rel of relationships) {
    recommendations.push(`Add INDEX on ${rel.fromTable}.${rel.fromColumn} for faster joins`);
  }
  
  const erDiagram = generateERDiagram(tables, relationships);
  
  return {
    relationships,
    recommendations: [...new Set(recommendations)].slice(0, 10),
    erDiagram
  };
}

/**
 * Detect primary key for a table
 */
function detectPrimaryKey(parsed: ParsedCSV, tableName: string): string | undefined {
  // Look for common primary key column names
  const pkNames = ['id', tableName.toLowerCase() + 'id', tableName.toLowerCase() + '_id', 'pk'];
  
  for (const pkName of pkNames) {
    const column = parsed.columnInfo.find(c => c.name.toLowerCase() === pkName);
    if (column) {
      // Verify it's unique and not null
      const values = parsed.rows.map(row => row[column.name]);
      const uniqueValues = new Set(values);
      const hasNulls = values.some(v => v === null || v === undefined || v === '');
      
      if (uniqueValues.size === values.length && !hasNulls) {
        return column.name;
      }
    }
  }
  
  // Fallback: find any unique, non-null column
  for (const column of parsed.columnInfo) {
    const values = parsed.rows.map(row => row[column.name]);
    const uniqueValues = new Set(values);
    const hasNulls = values.some(v => v === null || v === undefined || v === '');
    
    if (uniqueValues.size === values.length && !hasNulls) {
      return column.name;
    }
  }
  
  return undefined;
}

/**
 * Find relationships between two specific tables
 */
function findRelationshipsBetweenTables(fromTable: TableData, toTable: TableData): TableRelationship[] {
  const relationships: TableRelationship[] = [];
  
  if (!toTable.primaryKey) return relationships;
  
  // Check each column in fromTable for potential foreign keys
  for (const fromColumn of fromTable.parsed.columnInfo) {
    // Skip if it's the primary key of the source table
    if (fromColumn.name === fromTable.primaryKey) continue;
    
    // Check name similarity
    const nameSimilarity = calculateNameSimilarity(
      fromColumn.name,
      toTable.name,
      toTable.primaryKey
    );
    
    // Check data overlap
    const fromValues = fromTable.parsed.rows.map(row => row[fromColumn.name]);
    const toValues = toTable.parsed.rows.map(row => row[toTable.primaryKey!]);
    const dataOverlap = calculateDataOverlap(fromValues, toValues);
    
    // Calculate confidence based on multiple factors
    let confidence = 0;
    let reason = '';
    
    if (nameSimilarity > 0.7) {
      confidence += 0.4;
      reason += 'Column name suggests relationship. ';
    }
    
    if (dataOverlap > 0.8) {
      confidence += 0.6;
      reason += `${(dataOverlap * 100).toFixed(0)}% of values match target table. `;
    } else if (dataOverlap > 0.5) {
      confidence += 0.3;
      reason += `${(dataOverlap * 100).toFixed(0)}% of values match target table. `;
    }
    
    // Only include if confidence is reasonable
    if (confidence >= 0.5 && dataOverlap > 0) {
      relationships.push({
        fromTable: fromTable.name,
        fromColumn: fromColumn.name,
        toTable: toTable.name,
        toColumn: toTable.primaryKey,
        confidence: Math.min(confidence, 1.0),
        reason: reason.trim(),
        constraintName: `FK_${fromTable.name}_${toTable.name}_${fromColumn.name}`
      });
    }
  }
  
  return relationships;
}

/**
 * Calculate name similarity between column and potential target
 */
function calculateNameSimilarity(columnName: string, tableName: string, pkName: string): number {
  const col = columnName.toLowerCase();
  const table = tableName.toLowerCase();
  const pk = pkName.toLowerCase();
  
  // Exact match with table_id or tableid pattern
  if (col === table + 'id' || col === table + '_id') return 1.0;
  
  // Contains table name
  if (col.includes(table) && col.includes('id')) return 0.9;
  
  // Ends with ID and similar to table name
  if (col.endsWith('id') || col.endsWith('_id')) {
    const colBase = col.replace(/_?id$/, '');
    if (table.includes(colBase) || colBase.includes(table)) return 0.8;
  }
  
  // Check for singular/plural variations
  if (col === table.replace(/s$/, '') + 'id') return 0.9;
  
  return 0;
}

/**
 * Calculate data overlap percentage
 */
function calculateDataOverlap(sourceValues: any[], targetValues: any[]): number {
  if (sourceValues.length === 0) return 0;
  
  const targetSet = new Set(targetValues.filter(v => v !== null && v !== undefined && v !== ''));
  const sourceNonNull = sourceValues.filter(v => v !== null && v !== undefined && v !== '');
  
  if (sourceNonNull.length === 0) return 0;
  
  const matchingCount = sourceNonNull.filter(v => targetSet.has(v)).length;
  return matchingCount / sourceNonNull.length;
}

/**
 * Generate SQL foreign key constraints
 */
export function generateForeignKeySQL(
  relationships: TableRelationship[],
  dialect: 'sqlserver' | 'mysql' | 'postgresql' | 'sqlite' = 'sqlserver'
): string {
  let sql = '\n-- Foreign Key Constraints\n';
  sql += '-- Generated based on detected relationships\n\n';
  
  for (const rel of relationships) {
    sql += `-- Relationship: ${rel.fromTable}.${rel.fromColumn} → ${rel.toTable}.${rel.toColumn}\n`;
    sql += `-- Confidence: ${(rel.confidence * 100).toFixed(0)}% | Reason: ${rel.reason}\n`;
    
    if (dialect === 'sqlite') {
      // SQLite requires recreating table with FK constraints
      sql += `-- Note: SQLite requires table recreation to add foreign keys\n`;
      sql += `-- Add FOREIGN KEY(${rel.fromColumn}) REFERENCES ${rel.toTable}(${rel.toColumn}) to CREATE TABLE\n\n`;
    } else if (dialect === 'mysql') {
      sql += `ALTER TABLE ${rel.fromTable}\n`;
      sql += `  ADD CONSTRAINT ${rel.constraintName}\n`;
      sql += `  FOREIGN KEY (${rel.fromColumn})\n`;
      sql += `  REFERENCES ${rel.toTable}(${rel.toColumn})\n`;
      sql += `  ON DELETE CASCADE\n`;
      sql += `  ON UPDATE CASCADE;\n\n`;
    } else if (dialect === 'postgresql') {
      sql += `ALTER TABLE ${rel.fromTable}\n`;
      sql += `  ADD CONSTRAINT ${rel.constraintName}\n`;
      sql += `  FOREIGN KEY (${rel.fromColumn})\n`;
      sql += `  REFERENCES ${rel.toTable}(${rel.toColumn})\n`;
      sql += `  ON DELETE CASCADE\n`;
      sql += `  ON UPDATE CASCADE;\n\n`;
    } else { // SQL Server
      sql += `ALTER TABLE ${rel.fromTable}\n`;
      sql += `  ADD CONSTRAINT ${rel.constraintName}\n`;
      sql += `  FOREIGN KEY (${rel.fromColumn})\n`;
      sql += `  REFERENCES ${rel.toTable}(${rel.toColumn})\n`;
      sql += `  ON DELETE CASCADE\n`;
      sql += `  ON UPDATE CASCADE;\n\n`;
    }
  }
  
  return sql;
}

/**
 * Generate ER diagram in text format
 */
function generateERDiagram(tables: TableData[], relationships: TableRelationship[]): string {
  let diagram = '\n📐 ENTITY RELATIONSHIP DIAGRAM\n';
  diagram += '='.repeat(60) + '\n\n';
  
  // Show tables with their primary keys
  for (const table of tables) {
    diagram += `┌─ ${table.name}\n`;
    diagram += `│  PK: ${table.primaryKey || 'None detected'}\n`;
    diagram += `│  Columns: ${table.parsed.columnInfo.length}\n`;
    diagram += `│  Rows: ${table.parsed.rows.length}\n`;
    diagram += `└${'─'.repeat(30)}\n\n`;
  }
  
  // Show relationships
  if (relationships.length > 0) {
    diagram += '\n🔗 RELATIONSHIPS:\n\n';
    for (const rel of relationships) {
      const confidenceBar = '█'.repeat(Math.floor(rel.confidence * 10)) + '░'.repeat(10 - Math.floor(rel.confidence * 10));
      diagram += `${rel.fromTable}.${rel.fromColumn} ──→ ${rel.toTable}.${rel.toColumn}\n`;
      diagram += `   Confidence: [${confidenceBar}] ${(rel.confidence * 100).toFixed(0)}%\n`;
      diagram += `   ${rel.reason}\n\n`;
    }
  } else {
    diagram += '\n🔗 No relationships detected\n';
  }
  
  return diagram;
}

/**
 * Generate JOIN queries based on detected relationships
 */
export function generateSampleJoins(
  tables: TableData[],
  relationships: TableRelationship[],
  dialect: 'sqlserver' | 'mysql' | 'postgresql' | 'sqlite' = 'sqlserver'
): string {
  if (relationships.length === 0) return '';
  
  let sql = '\n-- Sample JOIN Queries\n';
  sql += '-- Based on detected relationships\n\n';
  
  // Group relationships by fromTable
  const groupedRels = new Map<string, TableRelationship[]>();
  for (const rel of relationships) {
    if (!groupedRels.has(rel.fromTable)) {
      groupedRels.set(rel.fromTable, []);
    }
    groupedRels.get(rel.fromTable)!.push(rel);
  }
  
  // Generate JOIN query for each table with relationships
  for (const [fromTable, rels] of groupedRels) {
    sql += `-- Join ${fromTable} with related tables\n`;
    sql += `SELECT\n`;
    
    // Add columns from all tables
    const allTables = [fromTable, ...rels.map(r => r.toTable)];
    sql += allTables.map(t => `  ${t}.*`).join(',\n');
    sql += `\nFROM ${fromTable}\n`;
    
    // Add JOINs
    for (const rel of rels) {
      sql += `  LEFT JOIN ${rel.toTable}\n`;
      sql += `    ON ${rel.fromTable}.${rel.fromColumn} = ${rel.toTable}.${rel.toColumn}\n`;
    }
    
    sql += `;\n\n`;
  }
  
  return sql;
}
