import { Controller, Get, Post, Body, Param, Query } from "@nestjs/common";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { AgentRunService } from "./agent-run.service";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { CreateAgentRunDto, CreateToolCallDto } from "./dto/create-agent-run.dto";

@ApiTags("Agent Runs")
@Controller("agent-runs")
export class AgentRunController {
  constructor(private readonly agentRunService: AgentRunService) {}

  @Post()
  @ApiOperation({ summary: "Create an agent run" })
  create(
    @CurrentUser("organizationId") orgId: string,
    @Body() dto: CreateAgentRunDto,
  ) {
    return this.agentRunService.create(orgId, dto);
  }

  @Get()
  @ApiOperation({ summary: "List agent runs" })
  list(
    @CurrentUser("organizationId") orgId: string,
    @Query("taskId") taskId?: string,
  ) {
    if (taskId) {
      return this.agentRunService.findByTask(orgId, taskId);
    }
    return this.agentRunService.findAll(orgId);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get an agent run by ID" })
  findOne(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
  ) {
    return this.agentRunService.findOne(id, orgId);
  }

  @Post(":id/status")
  @ApiOperation({ summary: "Update agent run status" })
  updateStatus(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
    @Body() body: { status: string; error?: string },
  ) {
    return this.agentRunService.updateStatus(id, orgId, body.status, body.error);
  }

  @Post(":id/tool-calls")
  @ApiOperation({ summary: "Add a tool call to an agent run" })
  addToolCall(
    @Param("id") id: string,
    @CurrentUser("organizationId") orgId: string,
    @Body() dto: CreateToolCallDto,
  ) {
    return this.agentRunService.addToolCall(orgId, id, dto.toolName, dto.input);
  }
}
