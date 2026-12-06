from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

UrgencyLevel = Literal["none", "information", "consultation", "urgent", "emergency"]
AnswerStatus = Literal["success", "insufficient_sources", "blocked", "provider_unavailable"]


class ChatMessage(BaseModel):
    model_config = ConfigDict(extra="ignore")

    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)


class PreSafety(BaseModel):
    model_config = ConfigDict(extra="ignore")

    flags: list[str] = Field(default_factory=list, max_length=20)
    urgency: UrgencyLevel = "none"


class AnswerRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    request_id: str = Field(min_length=1, max_length=64)
    user_pseudo_id: str = Field(min_length=1, max_length=64)
    locale: str = Field(default="fr", max_length=8)
    messages: list[ChatMessage] = Field(min_length=1, max_length=20)
    pre_safety: PreSafety = Field(default_factory=PreSafety)


class AnswerSection(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=80)
    content: str = Field(min_length=1, max_length=1500)


class ModelAnswer(BaseModel):
    """Sortie attendue du modèle, validée avant tout affichage."""

    model_config = ConfigDict(extra="forbid")

    summary: str = Field(min_length=1, max_length=300)
    # 3 sections pour le modèle : la 4e est réservée à l'avertissement ajouté
    # par le serveur (plafond de 4 sections côté Express).
    sections: list[AnswerSection] = Field(min_length=1, max_length=3)
    cited_sources: list[str] = Field(default_factory=list, max_length=5)


class AnswerSource(BaseModel):
    source_id: int
    citation_label: str


class AnswerPayload(BaseModel):
    summary: str
    sections: list[AnswerSection]
    sources: list[AnswerSource] = Field(default_factory=list)


class SafetyReport(BaseModel):
    flags: list[str] = Field(default_factory=list)
    output_blocked: bool = False


class Usage(BaseModel):
    model: str
    tokens_in: int = 0
    tokens_out: int = 0
    latency_ms: int = 0


class AnswerResponse(BaseModel):
    status: AnswerStatus
    answer: AnswerPayload
    urgency: UrgencyLevel
    safety: SafetyReport
    usage: Usage
    prompt_version: str
