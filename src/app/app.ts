import { App } from "@microsoft/teams.apps";
import { ChatPrompt } from "@microsoft/teams.ai";
import { LocalStorage } from "@microsoft/teams.common";
import { OpenAIChatModel } from "@microsoft/teams.openai";
import { MessageActivity, TokenCredentials } from '@microsoft/teams.api';
import { ManagedIdentityCredential } from '@azure/identity';
import * as fs from 'fs';
import * as path from 'path';
import config from "../config";
import { getMCPClient } from './mcpClient';
import { generateCompleteSQL, parseCSV } from './csvParser';
import { 
  analyzeCSV, 
  generateCreateTableTool, 
  generateInsertsTool,
  validateSQL,
  optimizeSchema 
} from './tools';
import { generateCompleteWorkingSchema, generateExecutionInstructions } from './schemaGenerator';

// Create storage for conversation history
const storage = new LocalStorage();

// Initialize MCP client for Microsoft Learn documentation
const mcpClient = getMCPClient();
mcpClient.connect().catch(err => {
  console.error('Failed to initialize MCP client:', err);
});

// Load instructions from file on initialization
function loadInstructions(): string {
  const instructionsFilePath = path.join(__dirname, "instructions.txt");
  return fs.readFileSync(instructionsFilePath, 'utf-8').trim();
}

// Load instructions once at startup
const instructions = loadInstructions();

const createTokenFactory = () => {
  return async (scope: string | string[], tenantId?: string): Promise<string> => {
    const managedIdentityCredential = new ManagedIdentityCredential({
        clientId: process.env.CLIENT_ID
      });
    const scopes = Array.isArray(scope) ? scope : [scope];
    const tokenResponse = await managedIdentityCredential.getToken(scopes, {
      tenantId: tenantId
    });
   
    return tokenResponse.token;
  };
};

// Configure authentication using TokenCredentials
const tokenCredentials: TokenCredentials = {
  clientId: process.env.CLIENT_ID || '',
  token: createTokenFactory()
};

const credentialOptions = config.MicrosoftAppType === "UserAssignedMsi" ? { ...tokenCredentials } : undefined;

// Create the app with storage
const app = new App({
  ...credentialOptions,
  storage
});

// Handle incoming messages
app.on('message', async ({ send, stream, activity }) => {
  //Get conversation history
  const conversationKey = `${activity.conversation.id}/${activity.from.id}`;
  const messages = storage.get(conversationKey) || [];

  try {
    // Check if message contains CSV data or conversion request
    let enhancedContext = '';
    const messageText = activity.text || '';
    
    // Detect CSV conversion requests
    const isCSVConversionRequest = /csv|table|data|convert|sql|insert|create table/i.test(messageText);
    const containsCSVData = /,.*\n.*,/s.test(messageText) || messageText.includes('\t');
    
    // AGENTIC WORKFLOW: Multi-step reasoning for CSV conversion
    if (containsCSVData && isCSVConversionRequest) {
      console.log('[Agent] Detected CSV conversion request - starting agentic workflow');
      
      try {
        const lines = messageText.split('\n');
        const csvLines = lines.filter(line => line.includes(',') || line.includes('\t'));
        
        if (csvLines.length >= 2) {
          const csvData = csvLines.join('\n');
          
          // STEP 1: Analyze CSV
          console.log('[Agent] Step 1: Analyzing CSV structure...');
          const analysis = await analyzeCSV(csvData);
          
          if (analysis.success) {
            enhancedContext += `\n\n[🔍 CSV Analysis - Chain of Thought]\n`;
            enhancedContext += analysis.reasoning || '';
            enhancedContext += `\n\nData Summary:\n`;
            enhancedContext += `- Rows: ${analysis.data.rowCount}\n`;
            enhancedContext += `- Columns: ${analysis.data.columnCount}\n`;
            enhancedContext += `- Column Details: ${analysis.data.columns.map((c: any) => `${c.name} (${c.inferredType})`).join(', ')}\n`;
            
            if (analysis.data.dataQuality.potentialIssues.length > 0) {
              enhancedContext += `\n⚠️ Data Quality Issues Found:\n${analysis.data.dataQuality.potentialIssues.map((i: string) => `  - ${i}`).join('\n')}\n`;
            }
            
            if (analysis.data.recommendations.length > 0) {
              enhancedContext += `\n💡 Recommendations:\n${analysis.data.recommendations.map((r: string) => `  - ${r}`).join('\n')}\n`;
            }
          }
          
          // STEP 2: Determine table name
          const tableNameMatch = messageText.match(/table\s+(?:name|called)?\s*:?\s*(\w+)/i);
          const tableName = tableNameMatch ? tableNameMatch[1] : 'ImportedData';
          
          // STEP 3: Generate CREATE TABLE with reasoning
          console.log('[Agent] Step 2: Generating CREATE TABLE with chain-of-thought...');
          const dialectMatch = messageText.match(/(mysql|postgresql|sqlite|sql\s*server)/i);
          const dialect = dialectMatch ? dialectMatch[1].replace(/\s+/g, '').toLowerCase() : 'sqlserver';
          
          const createResult = await generateCreateTableTool(csvData, tableName, { 
            dialect: dialect as any 
          });
          
          if (createResult.success) {
            enhancedContext += `\n\n[⚙️ CREATE TABLE Generation]\n`;
            enhancedContext += createResult.reasoning || '';
            enhancedContext += `\n\n${createResult.data.sql}\n`;
          }
          
          // STEP 4: Generate INSERTs
          console.log('[Agent] Step 3: Generating INSERT statements...');
          const insertResult = await generateInsertsTool(csvData, tableName, { 
            dialect: dialect as any 
          });
          
          if (insertResult.success) {
            enhancedContext += `\n\n[📝 INSERT Generation]\n`;
            enhancedContext += insertResult.reasoning || '';
            enhancedContext += `\n\n${insertResult.data.sql.substring(0, 1000)}${insertResult.data.sql.length > 1000 ? '...\n[Truncated for display]' : ''}\n`;
          }
          
          // STEP 5: Validate SQL
          console.log('[Agent] Step 4: Validating generated SQL...');
          const validationResult = await validateSQL(
            (createResult.data?.sql || '') + '\n' + (insertResult.data?.sql || '')
          );
          
          if (validationResult.data) {
            enhancedContext += `\n\n[✅ SQL Validation]\n`;
            enhancedContext += validationResult.reasoning || '';
          }
          
          // STEP 6: Optimize schema
          console.log('[Agent] Step 5: Analyzing optimization opportunities...');
          const optimizeResult = await optimizeSchema(csvData, tableName);
          
          if (optimizeResult.success && optimizeResult.data.recommendations.length > 0) {
            enhancedContext += `\n\n[🚀 Performance Optimization]\n`;
            enhancedContext += optimizeResult.reasoning || '';
          }
          
          // STEP 6: Generate Complete Working Schema
          console.log('[Agent] Step 6: Generating complete working schema...');
          const completeSchema = generateCompleteWorkingSchema(csvData, tableName, {
            dialect: dialect as any,
            includeDropTable: true,
            includeIndexes: true,
            includeSampleQueries: true,
            includeDocumentation: true,
          });
          
          enhancedContext += `\n\n[📋 Complete Working Schema Generated]\n`;
          enhancedContext += `✅ Production-ready SQL script created\n`;
          enhancedContext += `✅ ${completeSchema.steps.length} step-by-step instructions included\n`;
          enhancedContext += `✅ ${completeSchema.verification.length} verification queries provided\n`;
          enhancedContext += `\nMetadata:\n`;
          enhancedContext += `- Table: ${completeSchema.metadata.tableName}\n`;
          enhancedContext += `- Rows: ${completeSchema.metadata.rowCount}\n`;
          enhancedContext += `- Columns: ${completeSchema.metadata.columnCount}\n`;
          enhancedContext += `- Estimated Size: ${completeSchema.metadata.estimatedSize}\n`;
          enhancedContext += `\n📝 Step-by-Step Instructions:\n`;
          completeSchema.steps.forEach((step, idx) => {
            enhancedContext += `${idx + 1}. ${step}\n`;
          });
          
          enhancedContext += `\n\n🔍 Verification Queries:\n`;
          completeSchema.verification.forEach(query => {
            enhancedContext += `${query}\n`;
          });
          
          enhancedContext += `\n\n⚠️ Rollback Command (if needed):\n${completeSchema.rollback}\n`;
          
          // Add execution instructions
          const execInstructions = generateExecutionInstructions(dialect, undefined);
          enhancedContext += `\n\n${execInstructions}\n`;
          
          // Include the full script (truncated for display)
          enhancedContext += `\n\n📄 COMPLETE SQL SCRIPT:\n`;
          enhancedContext += `\`\`\`sql\n${completeSchema.script}\n\`\`\`\n`;
          
          console.log('[Agent] Agentic workflow complete - all steps executed');
        }
      } catch (agenticError) {
        console.error('[Agent] Error in agentic workflow:', agenticError);
        enhancedContext += `\n\n[Note: Advanced analysis encountered an issue, proceeding with basic conversion]\n`;
      }
    }
    // If CSV data is detected but no conversion request, still parse for context
    else if (containsCSVData) {
      try {
        const lines = messageText.split('\n');
        const csvLines = lines.filter(line => line.includes(',') || line.includes('\t'));
        
        if (csvLines.length >= 2) {
          const csvData = csvLines.join('\n');
          const parsed = parseCSV(csvData);
          enhancedContext = `\n\n[CSV Data Detected and Parsed]\n`;
          enhancedContext += `Columns: ${parsed.headers.join(', ')}\n`;
          enhancedContext += `Rows: ${parsed.rows.length}\n`;
          enhancedContext += `Inferred Types: ${parsed.columnInfo.map(c => `${c.name}: ${c.type}`).join(', ')}\n`;
        }
      } catch (parseError) {
        console.log('CSV parsing attempted but failed:', parseError);
      }
    }
    
    // If user is asking about SQL Server or Microsoft data technologies, fetch relevant docs
    if (mcpClient.isReady() && (
      /sql server|t-sql|tsql|azure sql|microsoft sql/i.test(messageText) ||
      /data type|insert|create table|primary key|index/i.test(messageText)
    )) {
      try {
        const docs = await mcpClient.searchDocs(messageText);
        if (docs && !docs.includes('unavailable') && !docs.includes('Error')) {
          enhancedContext += `\n\n[Microsoft Learn Documentation]\n${docs.substring(0, 1000)}\n`;
        }
      } catch (mcpError) {
        console.error('MCP search error:', mcpError);
      }
    }

    // Add enhanced context to the message if available
    let processedText = messageText;
    if (enhancedContext) {
      processedText = `${messageText}\n\n---\nContext Information:${enhancedContext}`;
    }

    const prompt = new ChatPrompt({
      messages,
      instructions,
      model: new OpenAIChatModel({
        model: config.openAIModelName,
        apiKey: config.openAIKey
      })
    })

    if (activity.conversation.isGroup) {
      // If the conversation is a group chat, we need to send the final response
      // back to the group chat
      const response = await prompt.send(processedText);
      const responseActivity = new MessageActivity(response.content).addAiGenerated().addFeedback();
      await send(responseActivity);
    } else {
        await prompt.send(processedText, {
          onChunk: (chunk) => {
            stream.emit(chunk);
          },
        });
      // We wrap the final response with an AI Generated indicator
      stream.emit(new MessageActivity().addAiGenerated().addFeedback());
    }
    storage.set(conversationKey, messages);
  } catch (error) {
    console.error('[ERROR] Full error details:', error);
    console.error('[ERROR] Error stack:', error instanceof Error ? error.stack : 'No stack trace');
    console.error('[ERROR] Error message:', error instanceof Error ? error.message : String(error));
    await send(`The agent encountered an error: ${error instanceof Error ? error.message : String(error)}`);
    await send("Please check the console logs for more details.");
  }
});

app.on('message.submit.feedback', async ({ activity }) => {
  //add custom feedback process logic here
  console.log("Your feedback is " + JSON.stringify(activity.value));
})

export default app;