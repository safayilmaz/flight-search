using Xunit;

namespace Flights.Api.Tests;

public static class WrongConnectionStrings
{
    public const string Secret = "never-show-this";

    public static TheoryData<string> All { get; } =
    [
        // Nothing listens on port 1.
        $"Host=127.0.0.1;Port=1;Username=nobody;Password={Secret}",
        // The Supabase dashboard shows this format. Npgsql repeats all of it in its own error.
        $"postgresql://nobody:{Secret}@127.0.0.1:1/postgres?pgbouncer=true",
        // A semicolon in the password starts a new setting.
        $"Host=127.0.0.1;Port=1;Username=nobody;Password=a;{Secret}=b",
    ];
}
