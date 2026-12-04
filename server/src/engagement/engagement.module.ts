import { Module } from "@nestjs/common";
import { EngagementService } from "./engagement.service";
import { EngagementController } from "./engagement.controller";
import { AuthModule } from "../auth/auth.module";

@Module({
  imports: [AuthModule],
  providers: [EngagementService],
  controllers: [EngagementController],
})
export class EngagementModule {}
