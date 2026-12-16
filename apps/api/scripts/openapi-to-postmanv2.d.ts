declare module "openapi-to-postmanv2" {
  interface ConvertResult {
    result: boolean;
    output: Array<{ data: unknown }>;
  }
  interface Converter {
    convert(
      input: { type: "json" | "file" | "string"; data: unknown },
      options: Record<string, unknown>,
      callback: (error: Error | null, result: ConvertResult) => void
    ): void;
  }
  const converter: Converter;
  export default converter;
}
