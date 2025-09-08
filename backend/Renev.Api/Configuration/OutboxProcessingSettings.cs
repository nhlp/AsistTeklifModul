// Configuration/OutboxProcessingSettings.cs
using System.ComponentModel.DataAnnotations;

public class OutboxProcessingSettings
{
    public const string SectionName = "OutboxProcessing";

    [Range(5, 300)]
    public int IntervalSeconds { get; set; } = 10;

    [Range(1, 100)]
    public int BatchSize { get; set; } = 20;

    [Range(1, 10)]
    public int MaxRetryCount { get; set; } = 3;

    [Range(60, 86400)] // 1 dakika ile 1 gün arası
    public int RetryDelaySeconds { get; set; } = 300; // 5 dakika

    public bool EnableRetryBackoff { get; set; } = true;
}