// Configuration/NebimSettingsValidator.cs
using Microsoft.Extensions.Options;

namespace Renev.Api.Configuration;

public class NebimSettingsValidator : IValidateOptions<NebimV3Settings>
{
    public ValidateOptionsResult Validate(string? name, NebimV3Settings options)
    {
        var failures = new List<string>();

        // URL validation
        if (!Uri.TryCreate(options.BaseUrl, UriKind.Absolute, out var uri))
        {
            failures.Add("BaseUrl must be a valid absolute URL");
        }

        if (string.IsNullOrWhiteSpace(options.DatabaseName))
        {
            failures.Add("DatabaseName cannot be empty");
        }

        if (failures.Any())
        {
            return ValidateOptionsResult.Fail(failures);
        }

        return ValidateOptionsResult.Success;
    }
}