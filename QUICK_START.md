# Quick Start Guide - CSV to SQL Agent

## Testing the Agent

### 1. Start the Agent
Press **F5** in VS Code or select:
- **Start Agent in Microsoft 365 Agents Playground** (recommended for testing)
- **Start Agent Locally** (for Teams Desktop Client)

### 2. Example Conversations

#### Example 1: Basic CSV Conversion
```
User: Convert this CSV to SQL:

Name, Age, Email
John Doe, 30, john@example.com
Jane Smith, 25, jane@example.com

Agent: [Analyzes the data and provides:]
- CREATE TABLE statement with proper data types
- INSERT statements for both rows
- Explanation of type choices
```

#### Example 2: With Table Name
```
User: Create SQL table called Employees from this data:

EmployeeID, FirstName, LastName, Salary, StartDate
1, John, Doe, 75000.50, 2020-01-15
2, Jane, Smith, 82000.00, 2019-06-20

Agent: [Generates:]
- CREATE TABLE Employees with appropriate columns
- INSERT statements with proper formatting
- Recommendations for indexes or constraints
```

#### Example 3: SQL Server Documentation
```
User: What's the best data type for storing email addresses in SQL Server?

Agent: [Queries Microsoft Learn and provides:]
- Detailed explanation of NVARCHAR vs VARCHAR
- Recommendations for length
- Best practices from Microsoft documentation
```

#### Example 4: Azure SQL Guidance
```
User: How do I bulk import large CSV files into Azure SQL Database?

Agent: [Provides:]
- Azure-specific guidance
- BULK INSERT examples
- Azure Data Factory recommendations
- Performance tips from Microsoft Learn
```

## Features to Try

### CSV Detection
The agent automatically detects CSV data in your messages:
- Comma-separated values
- Tab-separated values
- Paste from Excel

### Data Type Inference
Paste CSV data and the agent will:
- Detect integers, decimals, strings, dates, booleans
- Suggest appropriate SQL data types
- Handle NULL values
- Calculate VARCHAR lengths

### SQL Dialects
Specify your database:
- "Generate SQL Server statements"
- "Create MySQL compatible SQL"
- "Use PostgreSQL syntax"
- "SQLite format please"

### Microsoft Learn Integration
Ask about Microsoft technologies:
- "SQL Server best practices"
- "Azure SQL Database features"
- "T-SQL data types"
- "SQL Server indexes"

## Common Use Cases

### Use Case 1: Excel to Database
1. Copy data from Excel
2. Paste into chat with the agent
3. Specify: "Convert to SQL Server format for table Products"
4. Get complete CREATE and INSERT statements

### Use Case 2: Data Migration
1. Show the agent your CSV structure
2. Ask for optimization suggestions
3. Get recommendations for:
   - Primary keys
   - Indexes
   - Data types
   - Constraints

### Use Case 3: Learning SQL
1. Ask questions about SQL Server
2. Get Microsoft Learn documentation
3. See examples and best practices
4. Learn about Azure SQL features

## Tips for Best Results

✅ **Do:**
- Include column headers in your CSV
- Specify the table name you want
- Mention your database type if not SQL Server
- Ask for explanations of choices
- Request optimization suggestions

❌ **Avoid:**
- CSV without headers
- Extremely large datasets in chat (use file upload if available)
- Unbalanced quotes in string values

## Configuration

### Change OpenAI Model
Edit `src/config.ts`:
```typescript
openAIModelName: "gpt-4", // or "gpt-3.5-turbo"
```

### Modify Instructions
Edit `src/app/instructions.txt` to customize the agent's behavior.

## Troubleshooting

**Agent doesn't start:**
- Check that your OpenAI API key is set in `env/.env.playground.user`
- Ensure Node.js 20 or 22 is installed
- Run `npm install` to install dependencies

**MCP documentation unavailable:**
- This is normal if `@microsoft/mcp-server-docs` isn't accessible
- Agent will still work using its base knowledge
- No action needed

**CSV not detected:**
- Ensure data has commas or tabs between values
- Include headers in the first row
- Check that data has at least 2 rows (header + data)

## Next Steps

1. **Customize**: Edit `src/app/instructions.txt` to add specific requirements
2. **Extend**: Add custom functions for your specific use cases
3. **Deploy**: Use Teams Toolkit to deploy to Azure
4. **Share**: Install in your organization's Teams

## Need Help?

- Check `CSV_TO_SQL_GUIDE.md` for detailed documentation
- Review the code in `src/app/` for implementation details
- Ask the agent itself: "How can you help me with CSV to SQL conversion?"
