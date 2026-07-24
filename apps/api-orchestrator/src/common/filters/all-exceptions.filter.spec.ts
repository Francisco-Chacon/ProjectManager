import { AllExceptionsFilter } from "./all-exceptions.filter";
import { HttpException, HttpStatus } from "@nestjs/common";

describe("AllExceptionsFilter", () => {
  let filter: AllExceptionsFilter;
  let mockJson: jest.Mock;
  let mockStatus: jest.Mock;
  let mockResponse: Record<string, unknown>;
  let mockRequest: Record<string, unknown>;

  beforeEach(() => {
    filter = new AllExceptionsFilter();
    mockJson = jest.fn();
    mockStatus = jest.fn().mockReturnValue({ json: mockJson });
    mockRequest = { url: "/test", correlationId: "corr-123" };
    mockResponse = { status: mockStatus, json: mockJson };
  });

  it("handles HttpException", () => {
    const exception = new HttpException("test error", HttpStatus.BAD_REQUEST);
    const host = {
      switchToHttp: () => ({
        getResponse: () => mockResponse,
        getRequest: () => mockRequest,
      }),
    } as any;

    filter.catch(exception, host);
    expect(mockStatus).toHaveBeenCalledWith(400);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({ error: true, message: "test error", correlationId: "corr-123" }),
    );
  });

  it("handles unknown exception in production", () => {
    const originalEnv = process.env["NODE_ENV"];
    process.env["NODE_ENV"] = "production";
    const exception = new Error("sensitive detail");

    const host = {
      switchToHttp: () => ({
        getResponse: () => mockResponse,
        getRequest: () => mockRequest,
      }),
    } as any;

    filter.catch(exception, host);
    expect(mockStatus).toHaveBeenCalledWith(500);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Error interno del servidor" }),
    );
    process.env["NODE_ENV"] = originalEnv;
  });

  it("includes correlationId in response", () => {
    const exception = new HttpException("not found", HttpStatus.NOT_FOUND);
    const host = {
      switchToHttp: () => ({
        getResponse: () => mockResponse,
        getRequest: () => mockRequest,
      }),
    } as any;

    filter.catch(exception, host);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({ correlationId: "corr-123" }),
    );
  });
});
