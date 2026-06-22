import { toolActions, toolSchemas, type ToolName } from "./contracts.js";
import type { JsonObject, P2PRoute } from "./p2p-client.js";

export interface P2PCaller {
  call(route: P2PRoute, action: string, params: JsonObject): Promise<JsonObject>;
}

type HandlerMap = {
  [K in ToolName]: (input: unknown) => Promise<JsonObject>;
};

export function createToolHandlers(client: P2PCaller): HandlerMap {
  return Object.fromEntries(
    Object.keys(toolSchemas).map((name) => {
      const toolName = name as ToolName;
      return [
        toolName,
        async (input: unknown) => {
          const params = toolSchemas[toolName].parse(input) as JsonObject;
          const { route, action } = toolActions[toolName];
          return client.call(route, action, params);
        }
      ];
    })
  ) as HandlerMap;
}
