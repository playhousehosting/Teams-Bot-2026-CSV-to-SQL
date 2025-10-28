import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

/**
 * MCP Client wrapper for Microsoft Learn documentation access
 */
export class MCPClient {
  private client: Client | null = null;
  private transport: StdioClientTransport | null = null;
  private isConnected: boolean = false;

  /**
   * Initialize connection to Microsoft Learn MCP server
   */
  async connect(): Promise<void> {
    if (this.isConnected) {
      return;
    }

    // MCP integration is disabled for now as the Microsoft Learn MCP server
    // is not yet publicly available. The agent will work with its base knowledge.
    console.log("MCP integration: Using base knowledge (Microsoft Learn MCP server not yet available)");
    this.isConnected = false;
    
    // Uncomment below when Microsoft Learn MCP server becomes available:
    /*
    try {
      this.transport = new StdioClientTransport({
        command: "npx",
        args: ["-y", "@microsoft/mcp-server-docs@latest"],
      });

      this.client = new Client(
        {
          name: "csv-to-sql-agent",
          version: "1.0.0",
        },
        {
          capabilities: {
            tools: {},
          },
        }
      );

      await this.client.connect(this.transport);
      this.isConnected = true;
      console.log("Successfully connected to Microsoft Learn MCP server");
    } catch (error) {
      console.error("Failed to connect to MCP server:", error);
      this.isConnected = false;
    }
    */
  }

  /**
   * Search Microsoft Learn documentation
   */
  async searchDocs(query: string): Promise<string> {
    if (!this.isConnected || !this.client) {
      return "Microsoft Learn documentation is currently unavailable.";
    }

    try {
      const result = await this.client.callTool({
        name: "microsoft_docs_search",
        arguments: {
          query: query,
          maxResults: 3,
        },
      });

      if (result.content && Array.isArray(result.content) && result.content.length > 0) {
        return result.content
          .map((item: any) => {
            if (item.type === "text") {
              return item.text;
            }
            return "";
          })
          .join("\n\n");
      }

      return "No relevant documentation found.";
    } catch (error) {
      console.error("Error searching Microsoft docs:", error);
      return "Error searching documentation.";
    }
  }

  /**
   * Fetch complete Microsoft Learn documentation page
   */
  async fetchDocs(url: string): Promise<string> {
    if (!this.isConnected || !this.client) {
      return "Microsoft Learn documentation is currently unavailable.";
    }

    try {
      const result = await this.client.callTool({
        name: "microsoft_docs_fetch",
        arguments: {
          url: url,
        },
      });

      if (result.content && Array.isArray(result.content) && result.content.length > 0) {
        return result.content
          .map((item: any) => {
            if (item.type === "text") {
              return item.text;
            }
            return "";
          })
          .join("\n\n");
      }

      return "Could not fetch documentation.";
    } catch (error) {
      console.error("Error fetching Microsoft docs:", error);
      return "Error fetching documentation.";
    }
  }

  /**
   * Get SQL Server specific documentation
   */
  async getSQLServerDocs(topic: string): Promise<string> {
    const query = `SQL Server ${topic}`;
    return this.searchDocs(query);
  }

  /**
   * Get Azure SQL specific documentation
   */
  async getAzureSQLDocs(topic: string): Promise<string> {
    const query = `Azure SQL ${topic}`;
    return this.searchDocs(query);
  }

  /**
   * Disconnect from MCP server
   */
  async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.close();
      this.client = null;
    }
    this.isConnected = false;
    console.log("Disconnected from Microsoft Learn MCP server");
  }

  /**
   * Check if connected to MCP server
   */
  isReady(): boolean {
    return this.isConnected;
  }
}

// Singleton instance
let mcpClientInstance: MCPClient | null = null;

/**
 * Get or create the MCP client instance
 */
export function getMCPClient(): MCPClient {
  if (!mcpClientInstance) {
    mcpClientInstance = new MCPClient();
  }
  return mcpClientInstance;
}
