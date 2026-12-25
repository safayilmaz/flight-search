using System.Text;

namespace Flights.Api.Features.Airports;

public static class AirportSearch
{
    public const int MinLetters = 2;
    public const int MaxLength = 50;
    private const int MaxResults = 10;

    public static bool IsValid(string query) =>
        query.Length <= MaxLength && Simplify(query).Length >= MinLetters;

    // An empty query gives all airports. The web app loads them once and filters them itself.
    public static IReadOnlyList<Airport> Find(IEnumerable<Airport> airports, string query)
    {
        var searchText = Simplify(query);
        return
        [
            .. airports
                .Select(airport => (Airport: airport, Rank: GetRank(airport, searchText)))
                .Where(match => match.Rank is not null)
                .OrderBy(match => match.Rank)
                .ThenBy(match => Simplify(match.Airport.City), StringComparer.Ordinal)
                .ThenBy(match => match.Airport.IataCode, StringComparer.Ordinal)
                .Select(match => match.Airport)
                .Take(query == "" ? int.MaxValue : MaxResults),
        ];
    }

    // The lowest rank comes first.
    private static int? GetRank(Airport airport, string searchText)
    {
        if (airport.IataCode == searchText)
        {
            return 0;
        }

        if (HasWord(airport.City, searchText))
        {
            return 1;
        }

        return HasWord(airport.IataCode, searchText) || HasWord(airport.Name, searchText) ? 2 : null;
    }

    private static bool HasWord(string text, string start) =>
        $" {Simplify(text)}".Contains($" {start}", StringComparison.Ordinal);

    // "Tromsø" becomes "TROMSO". Unicode splits "í" into a letter and an accent, but not "ø" and the Turkish "ı".
    private static string Simplify(string text) =>
        KeepLetters(KeepLetters(text).Normalize(NormalizationForm.FormD))
            .ToUpperInvariant()
            .Replace('Ø', 'O')
            .Replace('ı', 'I')
            .Trim();

    // Accents are not letters, so they go too. Normalize throws an error for some symbols, so this also runs before it.
    private static string KeepLetters(string text) =>
        string.Concat(text.Where(character => char.IsLetterOrDigit(character) || character == ' '));
}
