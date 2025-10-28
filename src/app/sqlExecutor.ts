import * as sql from 'mssql';
import * as mysql from 'mysql2/promise';
import { Client as PgClient } from 'pg';
import * as sqlite3 from 'sqlite3';

/**
 * SQL Execution engine with safety checks
 * Supports SQL Server, MySQL, PostgreSQL, and SQLite
 */

export interface ConnectionConfig {
  dialect: 'sqlserver' | 'mysql' | 'postgresql' | 'sqlite';
  host?: string;
  port?: number;
  user?: string;
  password?: string;
  database?: string;
  filename?: string; // for SQLite
}

export interface ExecutionOptions {
  dryRun?: boolean;
  batchSize?: number;
  continueOnError?: boolean;
  timeout?: number; // milliseconds
}

export interface ExecutionResult {
  success: boolean;
  statementsExecuted: number;
  rowsAffected: number;
  errors: ExecutionError[];
  warnings: string[];
  duration: number; // milliseconds
  dryRun: boolean;
  executionLog: string[];
}

export interface ExecutionError {
  statement: string;
  error: string;
  lineNumber?: number;
}

/**
 * Execute SQL with safety checks
 */
export async function executeSQLSafely(
  sqlScript: string,
  config: ConnectionConfig,
  options: ExecutionOptions = {}
): Promise<ExecutionResult> {
  const startTime = Date.now();
  const {
    dryRun = true, // Default to dry-run for safety!
    batchSize = 1000,
    continueOnError = false,
    timeout = 30000
  } = options;
  
  const result: ExecutionResult = {
    success: false,
    statementsExecuted: 0,
    rowsAffected: 0,
    errors: [],
    warnings: [],
    duration: 0,
    dryRun,
    executionLog: []
  };
  
  // Perform safety checks
  const safetyCheck = performSafetyChecks(sqlScript, config);
  if (!safetyCheck.safe) {
    result.errors.push({
      statement: '',
      error: `Safety check failed: ${safetyCheck.reasons.join(', ')}`
    });
    result.duration = Date.now() - startTime;
    return result;
  }
  
  result.warnings.push(...safetyCheck.warnings);
  
  // Dry run: Just parse and validate
  if (dryRun) {
    result.executionLog.push('🔍 DRY RUN MODE - No actual changes will be made');
    const statements = splitSQLStatements(sqlScript);
    result.executionLog.push(`📝 Would execute ${statements.length} statements`);
    
    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i].trim();
      if (stmt) {
        result.executionLog.push(`  ${i + 1}. ${stmt.substring(0, 100)}...`);
      }
    }
    
    result.success = true;
    result.duration = Date.now() - startTime;
    return result;
  }
  
  // Actual execution
  try {
    result.executionLog.push('⚠️  LIVE EXECUTION MODE - Changes will be permanent!');
    
    switch (config.dialect) {
      case 'sqlserver':
        await executeSQLServer(sqlScript, config, result, options);
        break;
      case 'mysql':
        await executeMySQL(sqlScript, config, result, options);
        break;
      case 'postgresql':
        await executePostgreSQL(sqlScript, config, result, options);
        break;
      case 'sqlite':
        await executeSQLite(sqlScript, config, result, options);
        break;
    }
    
    result.success = result.errors.length === 0;
  } catch (error) {
    result.errors.push({
      statement: '',
      error: error instanceof Error ? error.message : String(error)
    });
  }
  
  result.duration = Date.now() - startTime;
  return result;
}

/**
 * Perform safety checks before execution
 */
function performSafetyChecks(sqlScript: string, config: ConnectionConfig): {
  safe: boolean;
  reasons: string[];
  warnings: string[];
} {
  const reasons: string[] = [];
  const warnings: string[] = [];
  const upperScript = sqlScript.toUpperCase();
  
  // Check for dangerous operations
  if (upperScript.includes('DROP DATABASE')) {
    reasons.push('Contains DROP DATABASE statement');
  }
  
  if (upperScript.includes('TRUNCATE')) {
    warnings.push('Contains TRUNCATE statement - will permanently delete data');
  }
  
  if (upperScript.includes('DELETE') && !upperScript.includes('WHERE')) {
    warnings.push('Contains DELETE without WHERE clause - will delete all rows');
  }
  
  if (upperScript.includes('UPDATE') && !upperScript.includes('WHERE')) {
    warnings.push('Contains UPDATE without WHERE clause - will update all rows');
  }
  
  // Check for production indicators
  if (config.database && (
    config.database.toLowerCase().includes('prod') ||
    config.database.toLowerCase().includes('production')
  )) {
    warnings.push('⚠️  WARNING: Database name suggests PRODUCTION environment!');
  }
  
  // Require explicit database
  if (!config.database && !config.filename && config.dialect !== 'sqlite') {
    reasons.push('No database specified in connection config');
  }
  
  return {
    safe: reasons.length === 0,
    reasons,
    warnings
  };
}

/**
 * Split SQL script into individual statements
 */
function splitSQLStatements(sqlScript: string): string[] {
  // Remove comments
  let cleaned = sqlScript.replace(/--[^\n]*/g, '');
  cleaned = cleaned.replace(/\/\*[\s\S]*?\*\//g, '');
  
  // Split by semicolon or GO
  const statements = cleaned.split(/;|\bGO\b/i);
  
  return statements.filter(s => s.trim().length > 0);
}

/**
 * Execute on SQL Server
 */
async function executeSQLServer(
  sqlScript: string,
  config: ConnectionConfig,
  result: ExecutionResult,
  options: ExecutionOptions
): Promise<void> {
  const poolConfig: sql.config = {
    server: config.host || 'localhost',
    database: config.database,
    user: config.user,
    password: config.password,
    port: config.port || 1433,
    options: {
      encrypt: true,
      trustServerCertificate: true,
      requestTimeout: options.timeout || 30000
    }
  };
  
  const pool = await sql.connect(poolConfig);
  
  try {
    const statements = splitSQLStatements(sqlScript);
    
    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i].trim();
      if (!stmt) continue;
      
      try {
        result.executionLog.push(`Executing statement ${i + 1}/${statements.length}...`);
        const queryResult = await pool.request().query(stmt);
        result.statementsExecuted++;
        result.rowsAffected += queryResult.rowsAffected[0] || 0;
        result.executionLog.push(`✓ Statement ${i + 1} completed (${queryResult.rowsAffected[0]} rows affected)`);
      } catch (error) {
        const execError: ExecutionError = {
          statement: stmt.substring(0, 200),
          error: error instanceof Error ? error.message : String(error),
          lineNumber: i + 1
        };
        result.errors.push(execError);
        result.executionLog.push(`✗ Statement ${i + 1} failed: ${execError.error}`);
        
        if (!options.continueOnError) {
          break;
        }
      }
    }
  } finally {
    await pool.close();
  }
}

/**
 * Execute on MySQL
 */
async function executeMySQL(
  sqlScript: string,
  config: ConnectionConfig,
  result: ExecutionResult,
  options: ExecutionOptions
): Promise<void> {
  const connection = await mysql.createConnection({
    host: config.host || 'localhost',
    port: config.port || 3306,
    user: config.user,
    password: config.password,
    database: config.database
  });
  
  try {
    const statements = splitSQLStatements(sqlScript);
    
    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i].trim();
      if (!stmt) continue;
      
      try {
        result.executionLog.push(`Executing statement ${i + 1}/${statements.length}...`);
        const [rows, fields] = await connection.execute(stmt);
        result.statementsExecuted++;
        const affectedRows = (rows as any).affectedRows || 0;
        result.rowsAffected += affectedRows;
        result.executionLog.push(`✓ Statement ${i + 1} completed (${affectedRows} rows affected)`);
      } catch (error) {
        const execError: ExecutionError = {
          statement: stmt.substring(0, 200),
          error: error instanceof Error ? error.message : String(error),
          lineNumber: i + 1
        };
        result.errors.push(execError);
        result.executionLog.push(`✗ Statement ${i + 1} failed: ${execError.error}`);
        
        if (!options.continueOnError) {
          break;
        }
      }
    }
  } finally {
    await connection.end();
  }
}

/**
 * Execute on PostgreSQL
 */
async function executePostgreSQL(
  sqlScript: string,
  config: ConnectionConfig,
  result: ExecutionResult,
  options: ExecutionOptions
): Promise<void> {
  const client = new PgClient({
    host: config.host || 'localhost',
    port: config.port || 5432,
    user: config.user,
    password: config.password,
    database: config.database
  });
  
  await client.connect();
  
  try {
    const statements = splitSQLStatements(sqlScript);
    
    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i].trim();
      if (!stmt) continue;
      
      try {
        result.executionLog.push(`Executing statement ${i + 1}/${statements.length}...`);
        const queryResult = await client.query(stmt);
        result.statementsExecuted++;
        result.rowsAffected += queryResult.rowCount || 0;
        result.executionLog.push(`✓ Statement ${i + 1} completed (${queryResult.rowCount} rows affected)`);
      } catch (error) {
        const execError: ExecutionError = {
          statement: stmt.substring(0, 200),
          error: error instanceof Error ? error.message : String(error),
          lineNumber: i + 1
        };
        result.errors.push(execError);
        result.executionLog.push(`✗ Statement ${i + 1} failed: ${execError.error}`);
        
        if (!options.continueOnError) {
          break;
        }
      }
    }
  } finally {
    await client.end();
  }
}

/**
 * Execute on SQLite
 */
async function executeSQLite(
  sqlScript: string,
  config: ConnectionConfig,
  result: ExecutionResult,
  options: ExecutionOptions
): Promise<void> {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(config.filename || ':memory:');
    const statements = splitSQLStatements(sqlScript);
    let currentIndex = 0;
    
    const executeNext = () => {
      if (currentIndex >= statements.length) {
        db.close(() => resolve());
        return;
      }
      
      const stmt = statements[currentIndex].trim();
      currentIndex++;
      
      if (!stmt) {
        executeNext();
        return;
      }
      
      result.executionLog.push(`Executing statement ${currentIndex}/${statements.length}...`);
      
      db.run(stmt, function(this: sqlite3.RunResult, err: Error | null) {
        if (err) {
          const execError: ExecutionError = {
            statement: stmt.substring(0, 200),
            error: err.message,
            lineNumber: currentIndex
          };
          result.errors.push(execError);
          result.executionLog.push(`✗ Statement ${currentIndex} failed: ${err.message}`);
          
          if (!options.continueOnError) {
            db.close(() => resolve());
            return;
          }
        } else {
          result.statementsExecuted++;
          result.rowsAffected += this.changes;
          result.executionLog.push(`✓ Statement ${currentIndex} completed (${this.changes} rows affected)`);
        }
        
        executeNext();
      });
    };
    
    executeNext();
  });
}

/**
 * Test connection to database
 */
export async function testConnection(config: ConnectionConfig): Promise<{ success: boolean; message: string }> {
  try {
    switch (config.dialect) {
      case 'sqlserver': {
        const pool = await sql.connect({
          server: config.host || 'localhost',
          database: config.database,
          user: config.user,
          password: config.password,
          port: config.port || 1433,
          options: { encrypt: true, trustServerCertificate: true }
        });
        await pool.close();
        return { success: true, message: 'SQL Server connection successful' };
      }
      
      case 'mysql': {
        const connection = await mysql.createConnection({
          host: config.host || 'localhost',
          port: config.port || 3306,
          user: config.user,
          password: config.password,
          database: config.database
        });
        await connection.end();
        return { success: true, message: 'MySQL connection successful' };
      }
      
      case 'postgresql': {
        const client = new PgClient({
          host: config.host || 'localhost',
          port: config.port || 5432,
          user: config.user,
          password: config.password,
          database: config.database
        });
        await client.connect();
        await client.end();
        return { success: true, message: 'PostgreSQL connection successful' };
      }
      
      case 'sqlite': {
        return new Promise((resolve) => {
          const db = new sqlite3.Database(config.filename || ':memory:', (err) => {
            if (err) {
              resolve({ success: false, message: `SQLite connection failed: ${err.message}` });
            } else {
              db.close();
              resolve({ success: true, message: 'SQLite connection successful' });
            }
          });
        });
      }
      
      default:
        return { success: false, message: 'Unknown database dialect' };
    }
  } catch (error) {
    return {
      success: false,
      message: `Connection failed: ${error instanceof Error ? error.message : String(error)}`
    };
  }
}
