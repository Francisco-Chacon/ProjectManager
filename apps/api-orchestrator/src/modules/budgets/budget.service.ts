import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../common/database/prisma.service";

@Injectable()
export class BudgetService {
  constructor(private readonly prisma: PrismaService) {}

  async create(orgId: string, name: string, amount: number, period: string) {
    return this.prisma.budget.create({
      data: { organizationId: orgId, name, amount, period },
    });
  }

  async findAll(orgId: string) {
    return this.prisma.budget.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: "desc" },
    });
  }

  async findOne(id: string, orgId: string) {
    const budget = await this.prisma.budget.findFirst({
      where: { id, organizationId: orgId },
    });
    if (!budget) throw new NotFoundException("Budget not found");
    return budget;
  }

  async update(id: string, orgId: string, data: Record<string, unknown>) {
    const result = await this.prisma.budget.updateMany({
      where: { id, organizationId: orgId },
      data: data as Prisma.BudgetUpdateInput,
    });
    if (result.count === 0) throw new NotFoundException("Budget not found");
    return this.findOne(id, orgId);
  }

  async remove(id: string, orgId: string) {
    const result = await this.prisma.budget.updateMany({
      where: { id, organizationId: orgId },
      data: { status: "archived" },
    });
    if (result.count === 0) throw new NotFoundException("Budget not found");
    return { id, status: "archived" };
  }

  async checkBudgetByUser(orgId: string, userId: string, amount: number) {
    const budgets = await this.prisma.budget.findMany({
      where: { organizationId: orgId, userId, status: "active" },
    });
    if (budgets.length === 0) return { amount, remaining: Infinity, fits: true, budgets: [] };

    const totalCap = budgets.reduce((sum, b) => sum + Number(b.amount) - Number(b.used), 0);
    return {
      amount,
      remaining: totalCap,
      fits: totalCap >= amount,
      budgets: budgets.map((b) => ({
        id: b.id,
        name: b.name,
        amount: Number(b.amount),
        used: Number(b.used),
        remaining: Number(b.amount) - Number(b.used),
      })),
    };
  }

  async checkBudget(orgId: string, amount: number) {
    const budgets = await this.prisma.budget.findMany({
      where: { organizationId: orgId, status: "active" },
    });
    const totalCap = budgets.reduce(
      (sum, b) => sum + Number(b.amount) - Number(b.used),
      0,
    );
    const remaining = totalCap;
    const fits = remaining >= amount;
    return {
      amount,
      remaining,
      fits,
      budgets: budgets.map((b) => ({
        id: b.id,
        name: b.name,
        amount: Number(b.amount),
        used: Number(b.used),
        remaining: Number(b.amount) - Number(b.used),
      })),
    };
  }

  async recordUsage(orgId: string, amount: number, budgetId?: string) {
    const where: Prisma.BudgetWhereInput = {
      organizationId: orgId,
      status: "active",
    };
    if (budgetId) where.id = budgetId;

    const budgets = await this.prisma.budget.findMany({ where });
    const target = budgets[0];
    if (!target) {
      throw new NotFoundException("No active budget available");
    }

    const newUsed = Number(target.used) + amount;
    if (newUsed > Number(target.amount)) {
      throw new Error("Budget exceeded");
    }

    return this.prisma.budget.update({
      where: { id: target.id },
      data: { used: newUsed },
    });
  }
}
