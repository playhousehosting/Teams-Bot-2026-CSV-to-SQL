/**
 * Complete Schema Generator with Step-by-Step Instructions
 * Generates production-ready SQL scripts with full documentation
 */

import { parseCSV, generateCreateTable, generateInserts, SQLGenerationOptions } from './csvParser';

export interface CompleteSchema {
  script: string;
  steps: string[];
  verification: string[];
  rollback: string;
  metadata: {
    tableName: string;
    rowCount: number;
    columnCount: number;
    estimatedSize: string;
    dialect: string;
  };
}

/**
 * Generate complete working schema with step-by-step instructions
 */
export function generateCompleteWorkingSchema(
  csvData: string,
  tableName: string,
  options: Partial<SQLGenerationOptions> & {
    databaseName?: string;
    includeDropTable?: boolean;
    includeIndexes?: boolean;
    includeSampleQueries?: boolean;
    includeDocumentation?: boolean;
  } = {}
): CompleteSchema {
  const {
    dialect = 'sqlserver',
    databaseName,
    schemaName = 'dbo',
    includeDropTable = true,
    includeIndexes = true,
    includeSampleQueries = true,
    includeDocumentation = true,
    includePrimaryKey = true,
    batchSize = 100,
  } = options;

  // Parse CSV
  const parsed = parseCSV(csvData);
  const fullTableName = schemaName ? `${schemaName}.${tableName}` : tableName;

  let script = '';
  const steps: string[] = [];
  const verification: string[] = [];

  // ========================================
  // HEADER & DOCUMENTATION
  // ========================================
  if (includeDocumentation) {
    script += `/*\n`;
    script += `================================================================================\n`;
    script += `  CSV to SQL Complete Working Schema\n`;
    script += `================================================================================\n`;
    script += `  Table Name:       ${fullTableName}\n`;
    script += `  Dialect:          ${dialect.toUpperCase()}\n`;
    script += `  Rows:             ${parsed.rows.length}\n`;
    script += `  Columns:          ${parsed.columnInfo.length}\n`;
    script += `  Generated:        ${new Date().toISOString()}\n`;
    script += `  \n`;
    script += `  Column Structure:\n`;
    parsed.columnInfo.forEach((col, idx) => {
      script += `    ${idx + 1}. ${col.name.padEnd(30)} ${col.type}${col.nullable ? '' : ' NOT NULL'}\n`;
    });
    script += `  \n`;
    script += `  Prerequisites:\n`;
    script += `    - Database access with CREATE TABLE permissions\n`;
    script += `    - ${dialect === 'sqlserver' ? 'SQL Server Management Studio or sqlcmd' : 'Database client for ' + dialect}\n`;
    script += `    - Sufficient storage space\n`;
    script += `================================================================================\n`;
    script += `*/\n\n`;
  }

  steps.push('Review the generated SQL script and prerequisites');
  steps.push('Ensure you have CREATE TABLE permissions on the target database');

  // ========================================
  // DATABASE SELECTION
  // ========================================
  if (databaseName) {
    script += `-- ========================================\n`;
    script += `-- STEP 1: Select Database\n`;
    script += `-- ========================================\n`;
    if (dialect === 'sqlserver') {
      script += `USE [${databaseName}];\n`;
      script += `GO\n\n`;
    } else if (dialect === 'mysql') {
      script += `USE \`${databaseName}\`;\n\n`;
    } else if (dialect === 'postgresql') {
      script += `\\c ${databaseName};\n\n`;
    }
    steps.push(`Connect to database: ${databaseName}`);
  }

  // ========================================
  // DROP TABLE (if requested)
  // ========================================
  if (includeDropTable) {
    script += `-- ========================================\n`;
    script += `-- STEP 2: Drop Existing Table (if exists)\n`;
    script += `-- ========================================\n`;
    script += `-- WARNING: This will delete all existing data in the table!\n`;
    script += `-- Comment out this section if you want to preserve existing data.\n\n`;
    
    if (dialect === 'sqlserver') {
      script += `IF OBJECT_ID('${fullTableName}', 'U') IS NOT NULL\n`;
      script += `  DROP TABLE ${fullTableName};\n`;
      script += `GO\n\n`;
    } else if (dialect === 'mysql') {
      script += `DROP TABLE IF EXISTS \`${tableName}\`;\n\n`;
    } else if (dialect === 'postgresql') {
      script += `DROP TABLE IF EXISTS ${tableName} CASCADE;\n\n`;
    } else if (dialect === 'sqlite') {
      script += `DROP TABLE IF EXISTS ${tableName};\n\n`;
    }
    
    steps.push('(Optional) Drop existing table if re-running the script');
  }

  // ========================================
  // CREATE TABLE
  // ========================================
  script += `-- ========================================\n`;
  script += `-- STEP 3: Create Table Structure\n`;
  script += `-- ========================================\n`;
  script += `-- This creates the table with appropriate data types and constraints.\n\n`;

  const createSQL = generateCreateTable(parsed, {
    tableName,
    dialect: dialect as any,
    includePrimaryKey,
    schemaName,
  });
  
  script += createSQL + '\n';
  steps.push(`Execute CREATE TABLE statement for ${tableName}`);

  // ========================================
  // INSERT DATA
  // ========================================
  script += `-- ========================================\n`;
  script += `-- STEP 4: Insert Data\n`;
  script += `-- ========================================\n`;
  script += `-- Inserting ${parsed.rows.length} rows in batches of ${batchSize}\n\n`;

  const insertSQL = generateInserts(parsed, {
    tableName,
    dialect: dialect as any,
    batchSize,
    schemaName,
  });

  script += insertSQL + '\n';
  steps.push(`Execute INSERT statements to load ${parsed.rows.length} rows`);

  // ========================================
  // CREATE INDEXES
  // ========================================
  if (includeIndexes) {
    script += `-- ========================================\n`;
    script += `-- STEP 5: Create Indexes (Optional but Recommended)\n`;
    script += `-- ========================================\n`;
    script += `-- These indexes will improve query performance.\n`;
    script += `-- Uncomment the indexes you need based on your query patterns.\n\n`;

    // Suggest indexes for high-cardinality columns
    const indexCandidates = parsed.columnInfo.filter((col, idx) => {
      const values = parsed.rows.map(row => row[idx]);
      const uniqueValues = new Set(values);
      return uniqueValues.size > values.length * 0.5 && col.type.includes('VARCHAR');
    });

    if (indexCandidates.length > 0) {
      indexCandidates.forEach(col => {
        if (dialect === 'sqlserver') {
          script += `-- CREATE NONCLUSTERED INDEX IX_${tableName}_${col.name}\n`;
          script += `-- ON ${fullTableName} (${col.name});\n`;
          script += `-- GO\n\n`;
        } else if (dialect === 'mysql') {
          script += `-- CREATE INDEX idx_${tableName}_${col.name}\n`;
          script += `-- ON \`${tableName}\` (\`${col.name}\`);\n\n`;
        } else if (dialect === 'postgresql') {
          script += `-- CREATE INDEX idx_${tableName}_${col.name}\n`;
          script += `-- ON ${tableName} (${col.name});\n\n`;
        }
      });
    } else {
      script += `-- No obvious index candidates detected.\n`;
      script += `-- Add indexes based on your WHERE, JOIN, and ORDER BY clauses.\n\n`;
    }

    steps.push('(Optional) Create indexes based on query patterns');
  }

  // ========================================
  // VERIFICATION QUERIES
  // ========================================
  if (includeSampleQueries) {
    script += `-- ========================================\n`;
    script += `-- STEP 6: Verify Data Import\n`;
    script += `-- ========================================\n`;
    script += `-- Run these queries to verify the import was successful.\n\n`;

    // Row count check
    script += `-- Check total row count (should be ${parsed.rows.length})\n`;
    if (dialect === 'sqlserver') {
      script += `SELECT COUNT(*) AS TotalRows FROM ${fullTableName};\n`;
      script += `GO\n\n`;
    } else {
      script += `SELECT COUNT(*) AS TotalRows FROM ${tableName};\n\n`;
    }
    verification.push(`SELECT COUNT(*) FROM ${tableName}; -- Expected: ${parsed.rows.length} rows`);

    // Sample data
    script += `-- View sample data\n`;
    if (dialect === 'sqlserver') {
      script += `SELECT TOP 10 * FROM ${fullTableName};\n`;
      script += `GO\n\n`;
    } else if (dialect === 'mysql' || dialect === 'sqlite') {
      script += `SELECT * FROM ${tableName} LIMIT 10;\n\n`;
    } else if (dialect === 'postgresql') {
      script += `SELECT * FROM ${tableName} LIMIT 10;\n\n`;
    }
    verification.push(`SELECT * FROM ${tableName} LIMIT 10; -- View sample data`);

    // Column-specific checks
    script += `-- Check for NULL values in each column\n`;
    parsed.columnInfo.forEach(col => {
      if (dialect === 'sqlserver') {
        script += `-- SELECT COUNT(*) AS NullCount_${col.name} FROM ${fullTableName} WHERE ${col.name} IS NULL;\n`;
      } else {
        script += `-- SELECT COUNT(*) AS NullCount_${col.name} FROM ${tableName} WHERE ${col.name} IS NULL;\n`;
      }
    });
    script += '\n';

    // Data range checks for numeric columns
    const numericColumns = parsed.columnInfo.filter(c => 
      c.type.includes('INT') || c.type.includes('DECIMAL') || c.type.includes('NUMERIC')
    );
    
    if (numericColumns.length > 0) {
      script += `-- Check data ranges for numeric columns\n`;
      numericColumns.forEach(col => {
        if (dialect === 'sqlserver') {
          script += `-- SELECT MIN(${col.name}) AS Min_${col.name}, MAX(${col.name}) AS Max_${col.name} FROM ${fullTableName};\n`;
        } else {
          script += `-- SELECT MIN(${col.name}) AS Min_${col.name}, MAX(${col.name}) AS Max_${col.name} FROM ${tableName};\n`;
        }
      });
      script += '\n';
    }

    steps.push('Run verification queries to confirm data was imported correctly');
  }

  // ========================================
  // ROLLBACK SECTION
  // ========================================
  script += `-- ========================================\n`;
  script += `-- ROLLBACK (if needed)\n`;
  script += `-- ========================================\n`;
  script += `-- If you need to undo this import, run:\n`;
  if (dialect === 'sqlserver') {
    script += `-- DROP TABLE ${fullTableName};\n`;
    script += `-- GO\n\n`;
  } else {
    script += `-- DROP TABLE ${tableName};\n\n`;
  }

  const rollback = dialect === 'sqlserver' 
    ? `DROP TABLE ${fullTableName}; GO`
    : `DROP TABLE ${tableName};`;

  // ========================================
  // SUCCESS MESSAGE
  // ========================================
  script += `-- ========================================\n`;
  script += `-- IMPORT COMPLETE!\n`;
  script += `-- ========================================\n`;
  script += `-- Your data has been successfully imported.\n`;
  script += `-- Table: ${fullTableName}\n`;
  script += `-- Rows: ${parsed.rows.length}\n`;
  script += `--\n`;
  script += `-- Next Steps:\n`;
  script += `-- 1. Grant appropriate permissions to users\n`;
  script += `-- 2. Update statistics for better query performance\n`;
  if (dialect === 'sqlserver') {
    script += `-- 3. Run: UPDATE STATISTICS ${fullTableName};\n`;
  }
  script += `-- 4. Test your application queries\n`;
  script += `-- 5. Set up backups if this is production data\n`;
  script += `================================================================================\n`;

  steps.push('Verify all data was imported correctly using the verification queries');
  steps.push('Grant necessary permissions to application users');
  steps.push('Update database statistics for optimal performance');

  // Calculate estimated size
  const avgRowSize = parsed.columnInfo.reduce((sum, col) => {
    if (col.type.includes('INT')) return sum + 4;
    if (col.type.includes('BIGINT')) return sum + 8;
    if (col.type.includes('DECIMAL')) return sum + 9;
    if (col.type.includes('DATE')) return sum + 3;
    if (col.maxLength) return sum + col.maxLength;
    return sum + 50; // default estimate
  }, 0);
  const estimatedSize = `${Math.ceil((avgRowSize * parsed.rows.length) / 1024)} KB`;

  return {
    script,
    steps,
    verification,
    rollback,
    metadata: {
      tableName: fullTableName,
      rowCount: parsed.rows.length,
      columnCount: parsed.columnInfo.length,
      estimatedSize,
      dialect,
    },
  };
}

/**
 * Generate execution instructions for specific database platform
 */
export function generateExecutionInstructions(dialect: string, databaseName?: string): string {
  let instructions = `## How to Execute This Script\n\n`;

  switch (dialect) {
    case 'sqlserver':
      instructions += `### Using SQL Server Management Studio (SSMS):\n`;
      instructions += `1. Open SQL Server Management Studio\n`;
      instructions += `2. Connect to your SQL Server instance\n`;
      if (databaseName) {
        instructions += `3. Select database "${databaseName}" from the dropdown\n`;
      }
      instructions += `4. Click "New Query" to open a query window\n`;
      instructions += `5. Copy and paste the entire script\n`;
      instructions += `6. Click "Execute" (F5) to run the script\n`;
      instructions += `7. Check the Messages tab for any errors\n\n`;
      
      instructions += `### Using sqlcmd (Command Line):\n`;
      instructions += `\`\`\`bash\n`;
      instructions += `sqlcmd -S ServerName -d ${databaseName || 'DatabaseName'} -i script.sql\n`;
      instructions += `\`\`\`\n\n`;
      break;

    case 'mysql':
      instructions += `### Using MySQL Workbench:\n`;
      instructions += `1. Open MySQL Workbench\n`;
      instructions += `2. Connect to your MySQL server\n`;
      instructions += `3. Click the "SQL" tab to open a query window\n`;
      instructions += `4. Copy and paste the entire script\n`;
      instructions += `5. Click the lightning bolt icon to execute\n\n`;
      
      instructions += `### Using mysql Command Line:\n`;
      instructions += `\`\`\`bash\n`;
      instructions += `mysql -u username -p ${databaseName || 'database_name'} < script.sql\n`;
      instructions += `\`\`\`\n\n`;
      break;

    case 'postgresql':
      instructions += `### Using pgAdmin:\n`;
      instructions += `1. Open pgAdmin\n`;
      instructions += `2. Connect to your PostgreSQL server\n`;
      instructions += `3. Right-click on the database and select "Query Tool"\n`;
      instructions += `4. Copy and paste the entire script\n`;
      instructions += `5. Click the "Execute" button (F5)\n\n`;
      
      instructions += `### Using psql Command Line:\n`;
      instructions += `\`\`\`bash\n`;
      instructions += `psql -U username -d ${databaseName || 'database_name'} -f script.sql\n`;
      instructions += `\`\`\`\n\n`;
      break;

    case 'sqlite':
      instructions += `### Using SQLite Command Line:\n`;
      instructions += `\`\`\`bash\n`;
      instructions += `sqlite3 ${databaseName || 'database.db'} < script.sql\n`;
      instructions += `\`\`\`\n\n`;
      
      instructions += `### Using DB Browser for SQLite:\n`;
      instructions += `1. Open DB Browser for SQLite\n`;
      instructions += `2. Open your database file\n`;
      instructions += `3. Go to the "Execute SQL" tab\n`;
      instructions += `4. Copy and paste the script\n`;
      instructions += `5. Click "Execute" (F5)\n\n`;
      break;
  }

  instructions += `## Troubleshooting\n\n`;
  instructions += `- **Permission Denied**: Ensure you have CREATE TABLE privileges\n`;
  instructions += `- **Table Already Exists**: Either drop the existing table or comment out the DROP statement\n`;
  instructions += `- **Syntax Errors**: Verify you selected the correct SQL dialect\n`;
  instructions += `- **Data Type Mismatches**: Review the inferred data types and adjust if needed\n`;

  return instructions;
}
