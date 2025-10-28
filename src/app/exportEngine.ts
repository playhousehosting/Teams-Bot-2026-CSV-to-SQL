import * as fs from 'fs/promises';
import * as path from 'path';

/**
 * Export engine for SQL scripts and ORM migrations
 * Supports multiple formats and frameworks
 */

export interface ExportOptions {
  format: 'sql' | 'entity-framework' | 'sequelize' | 'prisma' | 'typeorm' | 'django';
  outputPath?: string;
  tableName: string;
  namespace?: string; // for C# Entity Framework
  modelName?: string; // for ORM frameworks
}

export interface ExportResult {
  success: boolean;
  filePath?: string;
  content: string;
  format: string;
  message: string;
}

/**
 * Export SQL or migration in specified format
 */
export async function exportToFile(
  sqlScript: string,
  columns: Array<{ name: string; type: string; nullable: boolean }>,
  options: ExportOptions
): Promise<ExportResult> {
  let content = '';
  let fileExtension = '';
  
  switch (options.format) {
    case 'sql':
      content = sqlScript;
      fileExtension = '.sql';
      break;
      
    case 'entity-framework':
      content = generateEntityFrameworkMigration(columns, options);
      fileExtension = '.cs';
      break;
      
    case 'sequelize':
      content = generateSequelizeMigration(columns, options);
      fileExtension = '.js';
      break;
      
    case 'prisma':
      content = generatePrismaSchema(columns, options);
      fileExtension = '.prisma';
      break;
      
    case 'typeorm':
      content = generateTypeORMMigration(columns, options);
      fileExtension = '.ts';
      break;
      
    case 'django':
      content = generateDjangoModel(columns, options);
      fileExtension = '.py';
      break;
      
    default:
      return {
        success: false,
        content: '',
        format: options.format,
        message: `Unsupported format: ${options.format}`
      };
  }
  
  // Save to file if path provided
  if (options.outputPath) {
    try {
      const fileName = `${options.tableName}_${Date.now()}${fileExtension}`;
      const filePath = path.join(options.outputPath, fileName);
      await fs.writeFile(filePath, content, 'utf-8');
      
      return {
        success: true,
        filePath,
        content,
        format: options.format,
        message: `Exported successfully to ${filePath}`
      };
    } catch (error) {
      return {
        success: false,
        content,
        format: options.format,
        message: `Failed to write file: ${error instanceof Error ? error.message : String(error)}`
      };
    }
  }
  
  return {
    success: true,
    content,
    format: options.format,
    message: `Generated ${options.format} export successfully`
  };
}

/**
 * Generate Entity Framework migration (C#)
 */
function generateEntityFrameworkMigration(
  columns: Array<{ name: string; type: string; nullable: boolean }>,
  options: ExportOptions
): string {
  const timestamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0];
  const migrationName = `Create${options.tableName}Table`;
  const namespace = options.namespace || 'YourProject.Migrations';
  
  let code = `using Microsoft.EntityFrameworkCore.Migrations;\n\n`;
  code += `namespace ${namespace}\n{\n`;
  code += `    public partial class ${migrationName} : Migration\n    {\n`;
  code += `        protected override void Up(MigrationBuilder migrationBuilder)\n        {\n`;
  code += `            migrationBuilder.CreateTable(\n`;
  code += `                name: "${options.tableName}",\n`;
  code += `                columns: table => new\n`;
  code += `                {\n`;
  code += `                    Id = table.Column<int>(nullable: false)\n`;
  code += `                        .Annotation("SqlServer:Identity", "1, 1"),\n`;
  
  for (const col of columns) {
    const efType = mapToEntityFrameworkType(col.type);
    code += `                    ${col.name} = table.Column<${efType}>(nullable: ${col.nullable}),\n`;
  }
  
  code += `                },\n`;
  code += `                constraints: table =>\n`;
  code += `                {\n`;
  code += `                    table.PrimaryKey("PK_${options.tableName}", x => x.Id);\n`;
  code += `                });\n`;
  code += `        }\n\n`;
  code += `        protected override void Down(MigrationBuilder migrationBuilder)\n        {\n`;
  code += `            migrationBuilder.DropTable(name: "${options.tableName}");\n`;
  code += `        }\n`;
  code += `    }\n`;
  code += `}\n`;
  
  return code;
}

/**
 * Generate Sequelize migration (JavaScript)
 */
function generateSequelizeMigration(
  columns: Array<{ name: string; type: string; nullable: boolean }>,
  options: ExportOptions
): string {
  const timestamp = Date.now();
  
  let code = `'use strict';\n\n`;
  code += `module.exports = {\n`;
  code += `  up: async (queryInterface, Sequelize) => {\n`;
  code += `    await queryInterface.createTable('${options.tableName}', {\n`;
  code += `      id: {\n`;
  code += `        type: Sequelize.INTEGER,\n`;
  code += `        primaryKey: true,\n`;
  code += `        autoIncrement: true\n`;
  code += `      },\n`;
  
  for (const col of columns) {
    const seqType = mapToSequelizeType(col.type);
    code += `      ${col.name}: {\n`;
    code += `        type: Sequelize.${seqType},\n`;
    code += `        allowNull: ${col.nullable}\n`;
    code += `      },\n`;
  }
  
  code += `      createdAt: {\n`;
  code += `        type: Sequelize.DATE,\n`;
  code += `        allowNull: false\n`;
  code += `      },\n`;
  code += `      updatedAt: {\n`;
  code += `        type: Sequelize.DATE,\n`;
  code += `        allowNull: false\n`;
  code += `      }\n`;
  code += `    });\n`;
  code += `  },\n\n`;
  code += `  down: async (queryInterface, Sequelize) => {\n`;
  code += `    await queryInterface.dropTable('${options.tableName}');\n`;
  code += `  }\n`;
  code += `};\n`;
  
  return code;
}

/**
 * Generate Prisma schema
 */
function generatePrismaSchema(
  columns: Array<{ name: string; type: string; nullable: boolean }>,
  options: ExportOptions
): string {
  const modelName = options.modelName || options.tableName;
  
  let schema = `model ${modelName} {\n`;
  schema += `  id        Int      @id @default(autoincrement())\n`;
  
  for (const col of columns) {
    const prismaType = mapToPrismaType(col.type);
    const nullable = col.nullable ? '?' : '';
    schema += `  ${col.name.toLowerCase()}  ${prismaType}${nullable}\n`;
  }
  
  schema += `  createdAt DateTime @default(now())\n`;
  schema += `  updatedAt DateTime @updatedAt\n`;
  schema += `\n`;
  schema += `  @@map("${options.tableName}")\n`;
  schema += `}\n`;
  
  return schema;
}

/**
 * Generate TypeORM migration (TypeScript)
 */
function generateTypeORMMigration(
  columns: Array<{ name: string; type: string; nullable: boolean }>,
  options: ExportOptions
): string {
  const timestamp = Date.now();
  const className = `Create${options.tableName}${timestamp}`;
  
  let code = `import { MigrationInterface, QueryRunner, Table } from 'typeorm';\n\n`;
  code += `export class ${className} implements MigrationInterface {\n`;
  code += `  public async up(queryRunner: QueryRunner): Promise<void> {\n`;
  code += `    await queryRunner.createTable(\n`;
  code += `      new Table({\n`;
  code += `        name: '${options.tableName}',\n`;
  code += `        columns: [\n`;
  code += `          {\n`;
  code += `            name: 'id',\n`;
  code += `            type: 'int',\n`;
  code += `            isPrimary: true,\n`;
  code += `            isGenerated: true,\n`;
  code += `            generationStrategy: 'increment'\n`;
  code += `          },\n`;
  
  for (const col of columns) {
    const typeormType = mapToTypeORMType(col.type);
    code += `          {\n`;
    code += `            name: '${col.name}',\n`;
    code += `            type: '${typeormType}',\n`;
    code += `            isNullable: ${col.nullable}\n`;
    code += `          },\n`;
  }
  
  code += `        ]\n`;
  code += `      }),\n`;
  code += `      true\n`;
  code += `    );\n`;
  code += `  }\n\n`;
  code += `  public async down(queryRunner: QueryRunner): Promise<void> {\n`;
  code += `    await queryRunner.dropTable('${options.tableName}');\n`;
  code += `  }\n`;
  code += `}\n`;
  
  return code;
}

/**
 * Generate Django model (Python)
 */
function generateDjangoModel(
  columns: Array<{ name: string; type: string; nullable: boolean }>,
  options: ExportOptions
): string {
  const modelName = options.modelName || options.tableName;
  
  let code = `from django.db import models\n\n`;
  code += `class ${modelName}(models.Model):\n`;
  
  for (const col of columns) {
    const djangoType = mapToDjangoType(col.type);
    const nullable = col.nullable ? ', null=True, blank=True' : '';
    code += `    ${col.name.toLowerCase()} = models.${djangoType}${nullable})\n`;
  }
  
  code += `    created_at = models.DateTimeField(auto_now_add=True)\n`;
  code += `    updated_at = models.DateTimeField(auto_now=True)\n\n`;
  code += `    class Meta:\n`;
  code += `        db_table = '${options.tableName}'\n`;
  code += `        ordering = ['-created_at']\n\n`;
  code += `    def __str__(self):\n`;
  code += `        return f"${modelName} {self.id}"\n`;
  
  return code;
}

/**
 * Type mapping functions
 */
function mapToEntityFrameworkType(sqlType: string): string {
  const type = sqlType.toUpperCase();
  if (type.includes('INT')) return 'int';
  if (type.includes('DECIMAL') || type.includes('NUMERIC')) return 'decimal';
  if (type.includes('FLOAT') || type.includes('REAL')) return 'double';
  if (type.includes('BIT') || type.includes('BOOL')) return 'bool';
  if (type.includes('DATE') && !type.includes('TIME')) return 'DateTime';
  if (type.includes('DATETIME') || type.includes('TIMESTAMP')) return 'DateTime';
  return 'string';
}

function mapToSequelizeType(sqlType: string): string {
  const type = sqlType.toUpperCase();
  if (type.includes('INT')) return 'INTEGER';
  if (type.includes('DECIMAL')) return 'DECIMAL';
  if (type.includes('FLOAT')) return 'FLOAT';
  if (type.includes('BOOL') || type.includes('BIT')) return 'BOOLEAN';
  if (type.includes('DATE') && !type.includes('TIME')) return 'DATEONLY';
  if (type.includes('DATETIME') || type.includes('TIMESTAMP')) return 'DATE';
  if (type.includes('TEXT')) return 'TEXT';
  return 'STRING';
}

function mapToPrismaType(sqlType: string): string {
  const type = sqlType.toUpperCase();
  if (type.includes('INT')) return 'Int';
  if (type.includes('DECIMAL') || type.includes('FLOAT')) return 'Decimal';
  if (type.includes('BOOL') || type.includes('BIT')) return 'Boolean';
  if (type.includes('DATE')) return 'DateTime';
  return 'String';
}

function mapToTypeORMType(sqlType: string): string {
  const type = sqlType.toUpperCase();
  if (type.includes('INT')) return 'int';
  if (type.includes('DECIMAL')) return 'decimal';
  if (type.includes('FLOAT')) return 'float';
  if (type.includes('BOOL') || type.includes('BIT')) return 'boolean';
  if (type.includes('DATE')) return 'datetime';
  if (type.includes('TEXT')) return 'text';
  return 'varchar';
}

function mapToDjangoType(sqlType: string): string {
  const type = sqlType.toUpperCase();
  if (type.includes('INT')) return 'IntegerField(';
  if (type.includes('DECIMAL')) return 'DecimalField(max_digits=18, decimal_places=2';
  if (type.includes('FLOAT')) return 'FloatField(';
  if (type.includes('BOOL') || type.includes('BIT')) return 'BooleanField(';
  if (type.includes('DATE') && !type.includes('TIME')) return 'DateField(';
  if (type.includes('DATETIME')) return 'DateTimeField(';
  if (type.includes('TEXT')) return 'TextField(';
  return 'CharField(max_length=255';
}

/**
 * Generate download response for Teams
 */
export function generateDownloadCard(content: string, fileName: string, format: string): string {
  const card = {
    type: 'AdaptiveCard',
    version: '1.4',
    body: [
      {
        type: 'TextBlock',
        text: `✅ ${format.toUpperCase()} Export Ready`,
        size: 'Large',
        weight: 'Bolder'
      },
      {
        type: 'TextBlock',
        text: `File: ${fileName}`,
        wrap: true
      },
      {
        type: 'TextBlock',
        text: `Size: ${(content.length / 1024).toFixed(2)} KB`,
        spacing: 'Small'
      }
    ],
    actions: [
      {
        type: 'Action.OpenUrl',
        title: 'Download',
        url: `data:text/plain;charset=utf-8,${encodeURIComponent(content)}`
      }
    ]
  };
  
  return JSON.stringify(card);
}
