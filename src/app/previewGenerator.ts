import { ParsedCSV, parseCSV } from './csvParser';

/**
 * Preview generator for CSV data
 * Shows sample rows and statistics before SQL generation
 */

export interface DataPreview {
  tableName: string;
  totalRows: number;
  totalColumns: number;
  sampleRows: any[];
  columnStats: ColumnStatistics[];
  dataQuality: DataQualityReport;
  recommendations: string[];
}

export interface ColumnStatistics {
  name: string;
  inferredType: string;
  nullCount: number;
  nullPercentage: number;
  uniqueValues: number;
  sampleValues: string[];
  minLength?: number;
  maxLength?: number;
  minValue?: number;
  maxValue?: number;
}

export interface DataQualityReport {
  score: number; // 0-100
  issues: string[];
  warnings: string[];
  passed: string[];
}

/**
 * Generate preview of CSV data
 */
export function generatePreview(
  csvData: string,
  tableName: string = 'ImportedData',
  sampleSize: number = 10
): DataPreview {
  const parsed = parseCSV(csvData);
  const preview: DataPreview = {
    tableName,
    totalRows: parsed.rows.length,
    totalColumns: parsed.headers.length,
    sampleRows: parsed.rows.slice(0, sampleSize),
    columnStats: generateColumnStats(parsed),
    dataQuality: assessDataQuality(parsed),
    recommendations: generateRecommendations(parsed)
  };
  
  return preview;
}

/**
 * Generate statistics for each column
 */
function generateColumnStats(parsed: ParsedCSV): ColumnStatistics[] {
  const stats: ColumnStatistics[] = [];
  
  for (const column of parsed.columnInfo) {
    const values = parsed.rows.map(row => row[column.name]);
    const nonNullValues = values.filter(v => v !== null && v !== undefined && v !== '');
    const nullCount = values.length - nonNullValues.length;
    
    const stat: ColumnStatistics = {
      name: column.name,
      inferredType: column.type,
      nullCount: nullCount,
      nullPercentage: (nullCount / values.length) * 100,
      uniqueValues: new Set(nonNullValues).size,
      sampleValues: [...new Set(nonNullValues)].slice(0, 5).map(String)
    };
    
    // String length stats
    if (column.type.includes('VARCHAR') || column.type.includes('TEXT')) {
      const lengths = nonNullValues.map(v => String(v).length);
      stat.minLength = Math.min(...lengths);
      stat.maxLength = Math.max(...lengths);
    }
    
    // Numeric stats
    if (column.type === 'INT' || column.type === 'DECIMAL') {
      const numericValues = nonNullValues.map(v => parseFloat(String(v))).filter(n => !isNaN(n));
      if (numericValues.length > 0) {
        stat.minValue = Math.min(...numericValues);
        stat.maxValue = Math.max(...numericValues);
      }
    }
    
    stats.push(stat);
  }
  
  return stats;
}

/**
 * Assess overall data quality
 */
function assessDataQuality(parsed: ParsedCSV): DataQualityReport {
  const issues: string[] = [];
  const warnings: string[] = [];
  const passed: string[] = [];
  let score = 100;
  
  // Check for duplicate headers
  const headerSet = new Set(parsed.headers);
  if (headerSet.size < parsed.headers.length) {
    issues.push('Duplicate column names detected');
    score -= 20;
  } else {
    passed.push('No duplicate column names');
  }
  
  // Check for empty columns
  for (const column of parsed.columnInfo) {
    const values = parsed.rows.map(row => row[column.name]);
    const nonEmpty = values.filter(v => v !== null && v !== undefined && v !== '');
    
    if (nonEmpty.length === 0) {
      issues.push(`Column "${column.name}" is completely empty`);
      score -= 10;
    } else if (nonEmpty.length < values.length * 0.5) {
      warnings.push(`Column "${column.name}" is more than 50% empty (${((values.length - nonEmpty.length) / values.length * 100).toFixed(1)}%)`);
      score -= 5;
    } else {
      passed.push(`Column "${column.name}" has good data coverage`);
    }
  }
  
  // Check for duplicate rows
  const rowStrings = parsed.rows.map(row => JSON.stringify(row));
  const uniqueRows = new Set(rowStrings);
  if (uniqueRows.size < rowStrings.length) {
    const duplicateCount = rowStrings.length - uniqueRows.size;
    warnings.push(`${duplicateCount} duplicate rows detected`);
    score -= 5;
  } else {
    passed.push('No duplicate rows found');
  }
  
  // Check for consistent data types
  for (const column of parsed.columnInfo) {
    const values = parsed.rows.map(row => row[column.name]).filter(v => v !== null && v !== '');
    if (values.length > 0) {
      passed.push(`Column "${column.name}" has consistent data type (${column.type})`);
    }
  }
  
  return {
    score: Math.max(0, score),
    issues,
    warnings,
    passed
  };
}

/**
 * Generate recommendations based on preview
 */
function generateRecommendations(parsed: ParsedCSV): string[] {
  const recommendations: string[] = [];
  
  // Recommend primary key
  for (const column of parsed.columnInfo) {
    const values = parsed.rows.map(row => row[column.name]);
    const uniqueValues = new Set(values);
    
    if (uniqueValues.size === values.length && values.every(v => v !== null && v !== '')) {
      recommendations.push(`Consider making "${column.name}" a PRIMARY KEY (all values are unique and non-null)`);
      break;
    }
  }
  
  // Recommend indexes for high-cardinality columns
  for (const column of parsed.columnInfo) {
    const values = parsed.rows.map(row => row[column.name]);
    const uniqueValues = new Set(values);
    const cardinality = uniqueValues.size / values.length;
    
    if (cardinality > 0.7 && cardinality < 1.0) {
      recommendations.push(`Consider adding INDEX on "${column.name}" (high cardinality: ${(cardinality * 100).toFixed(0)}%)`);
    }
  }
  
  // Recommend NOT NULL constraints
  for (const column of parsed.columnInfo) {
    const values = parsed.rows.map(row => row[column.name]);
    const nonNullCount = values.filter(v => v !== null && v !== '').length;
    
    if (nonNullCount === values.length) {
      recommendations.push(`Column "${column.name}" can have NOT NULL constraint (no null values found)`);
    }
  }
  
  // Recommend data cleanup
  for (const column of parsed.columnInfo) {
    const values = parsed.rows.map(row => String(row[column.name] || ''));
    const hasWhitespace = values.some(v => v !== v.trim());
    
    if (hasWhitespace) {
      recommendations.push(`Consider trimming whitespace in column "${column.name}"`);
    }
  }
  
  return recommendations.slice(0, 5); // Top 5 recommendations
}

/**
 * Format preview as readable text
 */
export function formatPreviewText(preview: DataPreview): string {
  let output = '';
  
  output += `📊 DATA PREVIEW: ${preview.tableName}\n`;
  output += `${'='.repeat(60)}\n\n`;
  
  output += `📈 Summary:\n`;
  output += `  • Total Rows: ${preview.totalRows}\n`;
  output += `  • Total Columns: ${preview.totalColumns}\n`;
  output += `  • Data Quality Score: ${preview.dataQuality.score}/100\n\n`;
  
  output += `📋 Column Statistics:\n`;
  for (const stat of preview.columnStats) {
    output += `  • ${stat.name} (${stat.inferredType})\n`;
    output += `    - Unique values: ${stat.uniqueValues}\n`;
    output += `    - Null values: ${stat.nullCount} (${stat.nullPercentage.toFixed(1)}%)\n`;
    if (stat.minLength !== undefined && stat.maxLength !== undefined) {
      output += `    - Length range: ${stat.minLength}-${stat.maxLength} chars\n`;
    }
    if (stat.minValue !== undefined && stat.maxValue !== undefined) {
      output += `    - Value range: ${stat.minValue}-${stat.maxValue}\n`;
    }
    output += `    - Sample: ${stat.sampleValues.slice(0, 3).join(', ')}\n`;
  }
  
  output += `\n🔍 Sample Data (first ${preview.sampleRows.length} rows):\n`;
  if (preview.sampleRows.length > 0) {
    const headers = Object.keys(preview.sampleRows[0]);
    output += `  ${headers.join(' | ')}\n`;
    output += `  ${headers.map(() => '---').join('|')}\n`;
    for (const row of preview.sampleRows) {
      output += `  ${headers.map(h => String(row[h] || 'NULL')).join(' | ')}\n`;
    }
  }
  
  output += `\n✅ Data Quality Report:\n`;
  if (preview.dataQuality.issues.length > 0) {
    output += `  ❌ Issues:\n`;
    preview.dataQuality.issues.forEach(issue => output += `    - ${issue}\n`);
  }
  if (preview.dataQuality.warnings.length > 0) {
    output += `  ⚠️  Warnings:\n`;
    preview.dataQuality.warnings.forEach(warning => output += `    - ${warning}\n`);
  }
  if (preview.dataQuality.passed.length > 0) {
    output += `  ✓ Passed Checks:\n`;
    preview.dataQuality.passed.slice(0, 3).forEach(check => output += `    - ${check}\n`);
  }
  
  if (preview.recommendations.length > 0) {
    output += `\n💡 Recommendations:\n`;
    preview.recommendations.forEach(rec => output += `  • ${rec}\n`);
  }
  
  return output;
}
