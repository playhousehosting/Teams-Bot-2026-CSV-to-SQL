# CSV to SQL Conversion Agent

An intelligent Microsoft Teams agent powered by GPT-4o that converts CSV data into production-ready SQL scripts with complete documentation, validation, and optimization recommendations.

## 🚀 Features

### Core Capabilities
- **Intelligent CSV Parsing**: Automatic data type inference (INT, DECIMAL, NVARCHAR, BIT, DATE, DATETIME)
- **Multi-Dialect SQL Generation**: Support for SQL Server (T-SQL), MySQL, PostgreSQL, and SQLite
- **Chain-of-Thought Reasoning**: Transparent decision-making process for every conversion step
- **Agentic Workflow**: 6-step autonomous process with analysis, generation, validation, and optimization

### Advanced Features
- **Complete Working Schemas**: Production-ready scripts with headers, DROP statements, CREATE TABLE, INSERT statements, indexes, and verification queries
- **Step-by-Step Instructions**: Numbered execution steps for each SQL platform
- **Platform-Specific Guides**: Detailed execution instructions for SSMS, MySQL Workbench, pgAdmin, sqlite3, and Azure Data Studio
- **Data Quality Analysis**: Automatic detection of null values, duplicates, and data quality issues
- **SQL Validation**: Syntax checking, best practices verification, and security recommendations
- **Performance Optimization**: Index recommendations, foreign key detection, and partitioning advice
- **Rollback Procedures**: Safe database cleanup commands included in every script

### Agentic Tools
1. **analyzeCSV**: Deep data quality analysis with null detection and duplicate checking
2. **generateCreateTable**: Schema generation with reasoning and constraint recommendations
3. **generateInserts**: Optimized batch INSERT generation with proper escaping
4. **validateSQL**: Syntax validation and security best practices checking
5. **optimizeSchema**: Performance tuning with index and partitioning recommendations

## 📋 Prerequisites

To run this agent locally, you need:

- **[Node.js](https://nodejs.org/)**: Version 20 or 22
- **[Microsoft 365 Agents Toolkit](https://aka.ms/teams-toolkit)**: VS Code Extension (latest version)
- **[OpenAI API Key](https://platform.openai.com/)**: For GPT-4o model access
- **Git**: For cloning the repository

## 🔧 Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/playhousehosting/Teams-Bot-2026-CSV-to-SQL.git
   cd Teams-Bot-2026-CSV-to-SQL
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment**
   - Create `.env.playground.user` in the `env/` folder
   - Add your OpenAI API key:
     ```
     SECRET_OPENAI_API_KEY=sk-your-openai-key-here
     ```

4. **Build the project**
   ```bash
   npm run build
   ```

## 🏃‍♂️ Running the Agent

### Option 1: Microsoft 365 Agents Playground (Recommended)

1. Open the project in VS Code
2. Press **F5** or select **"Start Agent in Microsoft 365 Agents Playground"** from the debug menu
3. The agent will launch in your default browser
4. Start chatting with CSV data!

### Option 2: Teams Desktop Client

1. In VS Code, select the Microsoft 365 Agents Toolkit icon
2. Choose **"Start Agent in Desktop Client"**
3. The agent will open in Microsoft Teams desktop app

### Option 3: Run Tasks Manually

```bash
# Start the application
npm run dev:teamsfx:testtool

# In another terminal, launch the playground UI
npm run dev:teamsfx:launch-testtool
```

## 💬 How to Use

### Basic Conversion Example

Simply paste your CSV data and request conversion:

```
Convert this to SQL Server:
Name,Age,Department,Salary
John Doe,30,Engineering,75000
Jane Smith,28,Marketing,65000
Bob Wilson,35,Sales,70000
```

### Specify SQL Dialect

Request conversion to any supported database:

```
Convert this to MySQL:
ProductID,ProductName,Price,InStock
1,Laptop,999.99,true
2,Mouse,29.99,true
3,Keyboard,79.99,false
```

### What You'll Get

The agent provides:
- ✅ **CSV Analysis**: Column types, row counts, data quality report
- ✅ **Complete SQL Script**: Ready to execute with all statements
- ✅ **Step-by-Step Instructions**: Numbered guide for execution
- ✅ **Verification Queries**: Commands to confirm successful import
- ✅ **Rollback Commands**: Safe cleanup if needed
- ✅ **Platform-Specific Guide**: Tool-specific execution instructions
- ✅ **Optimization Tips**: Performance recommendations and index suggestions

## 🎯 Example Output

For a simple employee CSV, the agent generates:

1. **Header with metadata** (table name, row count, column count, timestamp)
2. **Database selection** (`USE YourDatabase;`)
3. **DROP TABLE statement** (for clean re-runs)
4. **CREATE TABLE** with proper data types and constraints
5. **Batch INSERT statements** (optimized for performance)
6. **Index recommendations** (for frequently queried columns)
7. **Verification queries** (SELECT, COUNT, etc.)
8. **Rollback procedure** (DROP TABLE command)
9. **Execution instructions** (platform-specific steps)

## 📚 Documentation

- **[CSV_TO_SQL_GUIDE.md](./CSV_TO_SQL_GUIDE.md)**: Complete user guide
- **[AGENTIC_FEATURES.md](./AGENTIC_FEATURES.md)**: Chain-of-thought and agentic workflow details
- **[COMPLETE_SCHEMA_FEATURE.md](./COMPLETE_SCHEMA_FEATURE.md)**: Complete schema generation documentation
- **[QUICK_START.md](./QUICK_START.md)**: Quick testing guide
- **[IMPLEMENTATION_SUMMARY.md](./IMPLEMENTATION_SUMMARY.md)**: Technical implementation details

## 🛠️ Configuration

### Change AI Model

Edit `src/config.ts`:
```typescript
openAIModelName: "gpt-4o" // or "gpt-3.5-turbo", "gpt-4-turbo"
```

### Customize Instructions

Edit `src/app/instructions.txt` to modify the agent's behavior, tone, or capabilities.

### Add Custom SQL Dialects

Extend `src/app/csvParser.ts` to add support for additional databases.


## 🏗️ Project Structure

| Folder/File | Contents |
| - | - |
| `.vscode/` | VSCode debugging configuration |
| `appPackage/` | Teams app manifest and icons |
| `env/` | Environment configuration files |
| `infra/` | Azure provisioning templates |
| `src/` | Source code |
| `src/app/app.ts` | Main application logic with agentic workflow |
| `src/app/instructions.txt` | System prompt with chain-of-thought guidance |
| `src/app/csvParser.ts` | CSV parsing and SQL generation engine |
| `src/app/tools.ts` | Agentic tools (analyze, generate, validate, optimize) |
| `src/app/schemaGenerator.ts` | Complete schema generation with documentation |
| `src/app/mcpClient.ts` | Microsoft Learn MCP integration (ready for future use) |
| `src/config.ts` | Environment variables and model configuration |
| `src/index.ts` | Application entry point |

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🔗 Related Resources

- [Teams AI Library V2](https://aka.ms/teams-ai-library-v2)
- [Microsoft 365 Agents Toolkit](https://aka.ms/teams-toolkit)
- [OpenAI Platform](https://platform.openai.com/)
- [Model Context Protocol](https://github.com/modelcontextprotocol/specification)

## 🐛 Troubleshooting

### Port Already in Use
If you see port conflicts, stop the running process:
```bash
# Windows PowerShell
Get-Process | Where-Object {(Get-NetTCPConnection -OwningProcess $_.Id -ErrorAction SilentlyContinue | Where-Object LocalPort -eq 3978)} | Stop-Process -Force
```

### OpenAI API Errors
- Verify your API key is correct in `.env.playground.user`
- Check your OpenAI account has available credits
- Ensure the model name in `src/config.ts` is valid

### Build Errors
```bash
# Clean and rebuild
npm run build
```

## 💡 Tips

- Start with small CSV samples to test functionality
- Use descriptive table names in your requests
- The agent works best with well-formatted CSV data
- Include dialect name (SQL Server, MySQL, PostgreSQL, SQLite) in your request for specific syntax
- Review the generated SQL before executing in production environments

## 📞 Support

For issues and questions:
- Open an issue on [GitHub](https://github.com/playhousehosting/Teams-Bot-2026-CSV-to-SQL/issues)
- Check existing documentation in the `/docs` folder

---

Built with ❤️ using Microsoft 365 Agents Toolkit and GPT-4o
|`m365agents.local.yml`|This overrides `m365agents.yml` with actions that enable local execution and debugging.|
|`m365agents.playground.yml`| This overrides `m365agents.yml` with actions that enable local execution and debugging in Microsoft 365 Agents Playground.|

## Extend the template

To extend the Basic AI Chatbot template with more AI capabilities, explore [Teams AI library V2 documentation](https://aka.ms/m365-agents-toolkit/teams-agent-extend-ai).

## Additional information and references

- [Microsoft 365 Agents Toolkit Documentations](https://docs.microsoft.com/microsoftteams/platform/toolkit/teams-toolkit-fundamentals)
- [Microsoft 365 Agents Toolkit CLI](https://aka.ms/teamsfx-toolkit-cli)
- [Microsoft 365 Agents Toolkit Samples](https://github.com/OfficeDev/TeamsFx-Samples)
