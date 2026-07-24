import { ResponseFormatInterceptor } from "./response-format.interceptor";
import { of } from "rxjs";

describe("ResponseFormatInterceptor", () => {
  let interceptor: ResponseFormatInterceptor<unknown>;
  let mockRequest: Record<string, unknown>;
  let mockContext: any;

  beforeEach(() => {
    interceptor = new ResponseFormatInterceptor();
    mockRequest = { correlationId: "corr-1" };
    mockContext = {
      switchToHttp: () => ({
        getRequest: () => mockRequest,
      }),
    } as any;
  });

  it("wraps response in standard format", (done) => {
    const callHandler = { handle: () => of({ id: "1", name: "test" }) };
    interceptor.intercept(mockContext, callHandler as any).subscribe((res: any) => {
      expect(res.error).toBe(false);
      expect(res.data).toEqual({ id: "1", name: "test" });
      expect(res.correlationId).toBe("corr-1");
      expect(res.timestamp).toBeDefined();
      done();
    });
  });

  it("passes through error responses", (done) => {
    const errorResp = { error: true, statusCode: 403, message: "forbidden" };
    const callHandler = { handle: () => of(errorResp) };
    interceptor.intercept(mockContext, callHandler as any).subscribe((res: any) => {
      expect(res).toEqual(errorResp);
      done();
    });
  });

  it("extracts meta when present", (done) => {
    const data = { data: [1, 2, 3], meta: { total: 3 } };
    const callHandler = { handle: () => of(data) };
    interceptor.intercept(mockContext, callHandler as any).subscribe((res: any) => {
      expect(res.data).toEqual([1, 2, 3]);
      expect(res.meta).toEqual({ total: 3 });
      done();
    });
  });
});
