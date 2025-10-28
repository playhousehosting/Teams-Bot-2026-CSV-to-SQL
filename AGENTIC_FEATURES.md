# Chain-of-Thought and Agentic Capabilities

## Overview

Your CSV to SQL agent now includes **chain-of-thought reasoning** and **agentic capabilities** that enable sophisticated, multi-step problem solving for CSV conversion tasks.

## What's New

### 🧠 Chain-of-Thought Reasoning

The agent now thinks step-by-step through complex conversions, explaining its reasoning:

```
User: Convert this CSV to SQL...

Agent:
🔍 Step 1: Analyzing CSV Structure...
- Detected 5 columns: Name, Age, Email, Salary, StartDate
- Found 10 data rows
- Data quality check: 2 nullable columns detected

⚙️ Step 2: Choosing Data Types...
- Name: NVARCHAR(50) - max length is 25 characters
- Age: INT - all values are integers
- Email: NVARCHAR(255) - standard email length
- Salary: DECIMAL(18,2) - currency values detected
- StartDate: DATE - valid date format

✅ Step 3: Generating SQL...
[SQL output with explanations]

💡 Recommendations:
- Add index on Email for faster lookups
- Consider NOT NULL constraint on Name column
```

### 🤖 Agentic Workflow

When the agent detects a CSV conversion request, it automatically:

1. **Analyzes** the CSV structure and data quality
2. **Generates** CREATE TABLE with type reasoning
3. **Creates** optimized INSERT statements
4. **Validates** the generated SQL
5. **Optimizes** with performance recommendations

All without requiring additional prompts!

## Agentic Tools

The agent has access to specialized tools:

### `analyze_csv`
**Purpose**: Deep analysis of CSV data
**Provides**:
- Row and column counts
- Inferred data types for each column
- NULL percentage analysis
- Duplicate row detection
- Data quality issues
- Optimization recommendations

**Example Output**:
```
Rows: 150
Columns: 6
Data Quality:
  - Column 'Phone' is 80% empty
  - Found 3 duplicate rows
Recommendations:
  - Consider using 'EmployeeID' as primary key (unique integer values)
```

### `generate_create_table`
**Purpose**: Generate CREATE TABLE with reasoning
**Features**:
- Explains each data type choice
- Shows max length calculations
- Identifies nullable columns
- Adds primary key reasoning

**Chain-of-Thought Example**:
```
Analyzing table structure for 'Employees'...
Detected 5 columns: ID, Name, Department, Salary, HireDate

Data types chosen:
  - ID: INT (unique integers, primary key candidate)
  - Name: NVARCHAR(100) (max length: 45)
  - Department: NVARCHAR(50) (max length: 20)
  - Salary: DECIMAL(18,2) (currency values)
  - HireDate: DATE (valid date strings)

Added auto-incrementing primary key for data integrity
```

### `generate_inserts`
**Purpose**: Create optimized INSERT statements
**Features**:
- Automatic batching for large datasets
- Proper value escaping
- NULL handling
- Performance-optimized batch sizes

**Example**:
```
Generating INSERT statements for 1000 rows...
Using batch size of 100 for optimal performance
Generated 10 batched INSERT statements
```

### `validate_sql`
**Purpose**: Check SQL for issues
**Detects**:
- Syntax problems
- Unmatched quotes
- Missing primary keys
- Performance anti-patterns
- Best practice violations

**Example Output**:
```
Validating SQL for common issues...
Found 0 issues and 2 warnings

Warnings:
  - No primary key defined - consider adding one for data integrity
  - Consider using specific VARCHAR length instead of MAX for better performance
```

### `optimize_schema`
**Purpose**: Suggest performance improvements
**Analyzes**:
- Index candidates (high-cardinality columns)
- Potential foreign keys
- Constraint recommendations
- Partitioning for large datasets
- Compression opportunities

**Example**:
```
Analyzing schema for optimization opportunities...
Identified 2 columns with high cardinality suitable for indexing

Recommendations:
  - Add indexes on: Email, EmployeeID
  - Consider foreign key constraints for: DepartmentID, ManagerID
  - Large dataset detected - partitioning may improve query performance
```

## How It Works

### Automatic Detection

The agent automatically triggers the agentic workflow when it detects:
1. CSV data in the message (comma or tab-separated)
2. Conversion-related keywords (convert, SQL, table, etc.)
3. At least 2 rows (header + data)

### 5-Step Process

```
User pastes CSV + conversion request
        ↓
[Step 1] Analyze CSV
    ↓
[Step 2] Generate CREATE TABLE with reasoning
    ↓
[Step 3] Generate INSERT statements
    ↓
[Step 4] Validate SQL for issues
    ↓
[Step 5] Provide optimization recommendations
    ↓
Agent presents comprehensive response with all analysis
```

### Manual Tool Usage

You can also request specific analyses:

```
"Analyze the quality of this CSV data..."
"What data types should I use for these columns?"
"Validate this SQL for me..."
"How can I optimize this table structure?"
```

## Example Conversations

### Example 1: Basic Conversion with Chain-of-Thought

**User**:
```
Convert to SQL:

Name, Age, Email, Active
John, 30, john@example.com, true
Jane, 25, jane@example.com, true
Bob, 35, bob@example.com, false
```

**Agent** (with agentic workflow):
```
🔍 CSV Analysis - Chain of Thought

Data Summary:
- Rows: 3
- Columns: 4
- Column Details: Name (NVARCHAR(50)), Age (INT), Email (NVARCHAR(255)), Active (BIT)

💡 Recommendations:
  - Consider using 'Age' as indexed column

⚙️ CREATE TABLE Generation

Analyzing table structure for 'ImportedData'...
Detected 4 columns: Name, Age, Email, Active

Data types chosen:
  - Name: NVARCHAR(50) (max length: 4)
  - Age: INT
  - Email: NVARCHAR(255) (max length: 19)
  - Active: BIT (boolean values)

Added auto-incrementing primary key for data integrity

CREATE TABLE ImportedData (
  Id INT IDENTITY(1,1) PRIMARY KEY,
  Name NVARCHAR(50) NOT NULL,
  Age INT NOT NULL,
  Email NVARCHAR(255) NOT NULL,
  Active BIT NOT NULL
);
GO

📝 INSERT Generation

Generating INSERT statements for 3 rows...
Using batch size of 50 for optimal performance
Generated 1 batched INSERT statements

INSERT INTO ImportedData (Name, Age, Email, Active)
VALUES
  ('John', 30, 'john@example.com', 1),
  ('Jane', 25, 'jane@example.com', 1),
  ('Bob', 35, 'bob@example.com', 0);
GO

✅ SQL Validation

Validating SQL for common issues...
Found 0 issues and 0 warnings

All checks passed! Your SQL is ready to execute.
```

### Example 2: Data Quality Analysis

**User**:
```
I have CSV data with some problems. Can you analyze it?

ID, Name, Email, Phone
1, John, john@test.com,
2, Jane, jane@test.com, 555-1234
3, Bob, , 555-5678
4, Alice, alice@test.com, 555-9012
```

**Agent**:
```
🔍 Performing deep CSV analysis...

Data Summary:
- Rows: 4
- Columns: 4

⚠️ Data Quality Issues Found:
  - Column 'Phone' is 25% empty
  - Column 'Email' is 25% empty

💡 Recommendations:
  - Consider using 'ID' as primary key (unique integer values)
  - Review nullable columns - determine which should be required

The data has some quality issues that should be addressed before import:
1. Missing phone number for ID 1
2. Missing email for ID 3

Would you like me to generate SQL that handles these NULL values appropriately?
```

### Example 3: Optimization Request

**User**:
```
How can I optimize this table for 50,000 customer records with frequent email lookups?

CustomerID, Name, Email, Phone, Address
```

**Agent**:
```
🚀 Analyzing optimization opportunities for high-volume data...

For 50,000 records with frequent email lookups, I recommend:

**Indexing Strategy**:
  - Add clustered index on CustomerID (primary key)
  - Add non-clustered index on Email for fast lookups
  - Consider index on Name if used in WHERE clauses

**Performance Optimizations**:
  - Use appropriate VARCHAR lengths (not MAX)
  - Consider partitioning if dataset grows beyond 100K rows
  - Enable page compression for Address column (reduces storage)

**SQL Server Specific**:
  - Use NVARCHAR only if storing Unicode characters
  - Consider columnstore index for analytics queries
  - Implement filtered index on Email WHERE Email IS NOT NULL

CREATE TABLE Customers (
  CustomerID INT IDENTITY(1,1) PRIMARY KEY,
  Name NVARCHAR(100) NOT NULL,
  Email NVARCHAR(255) NOT NULL,
  Phone NVARCHAR(20),
  Address NVARCHAR(500),
  INDEX IX_Customers_Email (Email)
);
```

## Benefits

### For Simple Requests
- **Faster**: Direct answers without extra prompting
- **Clearer**: Step-by-step explanations
- **Better**: Automatic best practices applied

### For Complex Requests
- **Comprehensive**: All aspects analyzed automatically
- **Proactive**: Issues identified before you ask
- **Educational**: Learn why decisions were made

### For Data Quality
- **Preventive**: Catches issues early
- **Informative**: Explains what's wrong and why
- **Actionable**: Provides specific fixes

## Logging

Watch the console for agentic workflow steps:
```
[Agent] Detected CSV conversion request - starting agentic workflow
[Agent] Step 1: Analyzing CSV structure...
[Agent] Step 2: Generating CREATE TABLE with chain-of-thought...
[Agent] Step 3: Generating INSERT statements...
[Agent] Step 4: Validating generated SQL...
[Agent] Step 5: Analyzing optimization opportunities...
[Agent] Agentic workflow complete - all steps executed
```

## Configuration

The agentic behavior is automatic but respects user intent:
- Detects when full workflow is needed
- Provides concise responses for simple questions
- Scales reasoning depth to question complexity

## Technical Details

### Tool Architecture
- Each tool returns structured results with reasoning
- Tools are chainable and composable
- Failures in one tool don't break the workflow
- All tools log their execution for debugging

### Performance
- Tools execute sequentially for chain-of-thought
- CSV parsing is cached within a request
- Large datasets are handled with streaming where possible
- Batch sizes auto-adjust based on data volume

## Troubleshooting

**Agent gives simple responses instead of chain-of-thought**:
- Ensure your message includes CSV data
- Include conversion keywords (convert, SQL, table)
- Ask for detailed analysis explicitly

**Want less detailed responses**:
- Ask specific questions instead of pasting full CSV
- Request "quick conversion" or "simple SQL"
- Agent will adapt to your preference

**Tool errors in console**:
- Check CSV format (headers required)
- Ensure data has at least one row
- Verify commas/tabs are consistent

## Summary

Your agent now:
✅ Thinks step-by-step through problems
✅ Explains its reasoning
✅ Automatically analyzes data quality
✅ Generates optimized SQL
✅ Validates output
✅ Provides performance recommendations

All while maintaining conversational naturalness!
