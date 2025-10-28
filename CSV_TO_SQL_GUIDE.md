# CSV to SQL Conversion Agent

An intelligent Microsoft 365 agent that helps you convert CSV data into SQL statements with AI assistance. Powered by Microsoft Learn documentation for accurate SQL Server, Azure SQL, and other Microsoft data platform guidance.

## Features

### 🔄 CSV to SQL Conversion
- **Automatic Data Type Detection**: Intelligently infers SQL data types from your CSV data
- **Multiple SQL Dialects**: Support for SQL Server, MySQL, PostgreSQL, and SQLite
- **Smart Table Generation**: Creates optimized CREATE TABLE statements
- **Batch INSERT Statements**: Generates efficient INSERT statements with batching
- **Data Quality Analysis**: Identifies NULL values, duplicates, and potential issues

### 📚 Microsoft Learn Integration
- **Real-time Documentation Access**: Queries Microsoft Learn for accurate, up-to-date information
- **SQL Server Best Practices**: Provides guidance on T-SQL, data types, and optimization
- **Azure SQL Guidance**: Offers Azure-specific recommendations and patterns
- **Contextual Help**: Automatically fetches relevant documentation based on your questions

### 🎯 Key Capabilities
- Parse CSV data from inline text, tables, or file contents
- Detect column names and infer appropriate SQL data types
- Generate CREATE TABLE statements with proper constraints
- Create INSERT statements with proper value escaping
- Support for primary keys, indexes, and NULL handling
- Table and column naming best practices
- Performance optimization suggestions

## Usage Examples

### Basic CSV Conversion

**User Input:**
```
Convert this CSV to SQL:

Name, Age, Email, Active
John Doe, 30, john@example.com, true
Jane Smith, 25, jane@example.com, true
Bob Wilson, 35, bob@example.com, false
```

**Agent Response:**
The agent will analyze the data and generate:
- CREATE TABLE statement with appropriate data types
- INSERT statements for all rows
- Recommendations for optimization

### With Microsoft Learn Documentation

**User Input:**
```
What's the best data type in SQL Server for storing currency values?
```

**Agent Response:**
The agent will query Microsoft Learn and provide accurate documentation about MONEY vs DECIMAL data types with references.

### Advanced Scenarios

**User Input:**
```
I have a large CSV with customer data. What's the best way to import it into Azure SQL Database?
```

**Agent Response:**
The agent will provide guidance on:
- BULK INSERT options
- Azure Data Factory integration
- Performance considerations
- Best practices for Azure SQL

## Project Structure

```
├── src/
│   ├── app/
│   │   ├── app.ts              # Main application logic with CSV detection
│   │   ├── instructions.txt    # Agent system prompt and capabilities
│   │   ├── mcpClient.ts        # Microsoft Learn MCP integration
│   │   └── csvParser.ts        # CSV parsing and SQL generation utilities
│   ├── config.ts               # Configuration settings
│   └── index.ts                # Entry point
├── appPackage/
│   └── manifest.json           # Teams app manifest
└── package.json
```

## Getting Started

### Prerequisites
- Node.js 20 or 22
- Microsoft 365 account
- OpenAI API key

### Installation

1. Install dependencies:
```bash
npm install
```

2. Set up environment variables in `env/.env.playground.user`:
```
SECRET_OPENAI_API_KEY=your_openai_api_key
```

3. Build the project:
```bash
npm run build
```

### Running the Agent

#### Microsoft 365 Agents Playground
Press F5 in VS Code or select "Start Agent in Microsoft 365 Agents Playground" task

#### Teams Desktop Client
Select "Start Agent Locally" or "Start Agent (Sandbox)" task

## Configuration

### SQL Dialect
The agent defaults to SQL Server (T-SQL) but can work with:
- `sqlserver` - Microsoft SQL Server / T-SQL
- `mysql` - MySQL
- `postgresql` - PostgreSQL
- `sqlite` - SQLite

### OpenAI Model
Update `src/config.ts` to change the model:
```typescript
openAIModelName: "gpt-4" // or "gpt-3.5-turbo"
```

## MCP Integration

The agent integrates with Microsoft Learn Model Context Protocol (MCP) server to access real-time documentation. The MCP client automatically:

1. Connects to `@microsoft/mcp-server-docs`
2. Searches documentation based on user queries
3. Fetches complete documentation pages when needed
4. Provides SQL Server and Azure SQL specific guidance

If MCP connection fails, the agent continues to work with its trained knowledge.

## CSV Parsing Features

### Supported Data Types
- **Integers**: TINYINT, SMALLINT, INT, BIGINT
- **Decimals**: DECIMAL(18,2)
- **Strings**: NVARCHAR with automatic length detection
- **Booleans**: BIT (SQL Server) or BOOLEAN
- **Dates**: DATE for valid date strings

### Smart Features
- Automatic NULL detection
- Single quote escaping for string values
- Column name sanitization (removes special characters)
- Maximum length calculation for VARCHAR columns
- Primary key generation option

## Development

### Build
```bash
npm run build
```

### Watch Mode
```bash
npm run watch
```

### Testing
Run the agent in Microsoft 365 Agents Playground for quick testing with F5

## Technologies Used

- **Microsoft Teams Apps Framework**: `@microsoft/teams.apps`, `@microsoft/teams.ai`
- **Model Context Protocol**: `@modelcontextprotocol/sdk`
- **CSV Parsing**: `papaparse`
- **OpenAI Integration**: `@microsoft/teams.openai`
- **Azure Identity**: `@azure/identity`

## Tips for Best Results

1. **Include Headers**: Always include column headers in your CSV data
2. **Specify Table Name**: Mention the desired table name in your request
3. **Specify Dialect**: If not using SQL Server, mention your database type
4. **Ask for Optimizations**: Request index suggestions for large tables
5. **Use Microsoft Learn**: Ask SQL Server specific questions to trigger documentation lookup

## Example Queries

- "Convert this CSV to SQL Server format"
- "Generate a CREATE TABLE for this data"
- "What's the best way to bulk insert into Azure SQL?"
- "Show me SQL Server data types for these columns"
- "Create SQL with a primary key on the ID column"
- "Generate MySQL compatible INSERT statements"

## Troubleshooting

### MCP Connection Issues
If you see "Microsoft Learn documentation is currently unavailable":
- Check that Node.js is installed and accessible
- Ensure `@microsoft/mcp-server-docs` can be installed via npx
- The agent will continue working with its base knowledge

### CSV Parsing Errors
- Ensure your CSV has headers
- Check for proper comma/tab separation
- Verify quotes are balanced in string values

## License

MIT
