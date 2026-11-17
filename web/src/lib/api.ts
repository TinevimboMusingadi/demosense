import type { components } from "./api-types";

type S = components["schemas"];
export type Post = S["PostOut"];
export type Feed = S["FeedOut"];
export type Comment = S["CommentOut"];
export type User = S["UserOut"];
export type UserBrief = S["UserBrief"];
export type Community = S["CommunityOut"];
export type CommunityDetail = S["CommunityDetail"];
export type County = S["CountyOut"];
export type Survey = S["SurveyOut"];
export type SurveyQuestion = S["SurveyQuestionOut"];
export type QuestionResult = S["QuestionResult"];
export type Kpi = S["Kpi"];
export type CountyStat = S["CountyStat"];
export type TrendPoint = S["TrendPoint"];
export type Alert = S["AlertOut"];
export type Summary = S["SummaryOut"];
export type ClubHealthRow = S["ClubHealthRow"];
export type EventItem = S["EventOut"];
export type Ticket = S["TicketOut"];
export type PostCreate = S["PostCreate"];

export class ApiError extends Error {
  constructor(
    public status: number,
    public detail: unknown,
  ) {
    super(typeof detail === "string" ? detail : formatDetail(detail));
  }
}

