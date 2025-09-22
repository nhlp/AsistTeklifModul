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

        // Password strength check (optional)
        //if (options.Password.Length < 3)
        //{
          //  failures.Add("Password should be at least 3 characters long");
        //}

        // Database name validation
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