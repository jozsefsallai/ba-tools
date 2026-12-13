import type {
  InitResponse,
  NativeModulesType,
  SimulateInventoryManagementResponse,
  WorkerEvent,
} from "@/workers/types";

import "../../public/wasm/wasm_exec";

let nativeModulesInitialized = false;
let nativeModules: NativeModulesType | null = null;
let error: Error | null = null;

async function loadNativeModules(baseUrl: string) {
  try {
    // @ts-expect-error Go is defined by TinyGo's wasm_exec.js, which has no types
    const go = new Go();
    let source: WebAssembly.WebAssemblyInstantiatedSource;

    if ("instantiateStreaming" in WebAssembly) {
      source = await WebAssembly.instantiateStreaming(
        fetch(`${baseUrl}/wasm/main.wasm`),
        go.importObject,
      );
    } else {
      const response = await fetch(`${baseUrl}/wasm/main.wasm`);
      const buffer = await response.arrayBuffer();

      source = await WebAssembly.instantiate(buffer, go.importObject);
    }

    go.run(source.instance);

    nativeModules =
      (
        globalThis as {
          NativeModules?: NativeModulesType;
        }
      ).NativeModules ?? null;

    nativeModulesInitialized = true;
  } catch (caught) {
    error = caught as Error;
  }
}

self.addEventListener("message", async (event: MessageEvent<WorkerEvent>) => {
  switch (event.data.type) {
    case "init": {
      if (!nativeModulesInitialized) {
        await loadNativeModules(event.data.payload.baseUrl);
      }

      self.postMessage({
        type: "init",
        success: nativeModulesInitialized,
        error: error ? error.toString() : undefined,
      } satisfies InitResponse);

      break;
    }

    case "simulate_inventory_management": {
      if (!nativeModules) {
        self.postMessage({
          type: "simulate_inventory_management",
          result: {
            result: null,
            error: "Native modules not loaded",
          },
        } satisfies SimulateInventoryManagementResponse);

        return;
      }

      const simulation = nativeModules.simulateInventoryManagement(
        event.data.payload,
      );

      self.postMessage({
        type: "simulate_inventory_management",
        result: simulation,
      } satisfies SimulateInventoryManagementResponse);

      break;
    }
  }
});
