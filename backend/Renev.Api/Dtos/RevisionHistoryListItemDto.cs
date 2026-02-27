namespace Renev.Api.Dtos;

public record RevisionHistoryListItemDto(
    Guid Id,
    string RevisionNote,
    string RequestedBy,
    string RequestedByName,
    DateTime CreatedAt
);
