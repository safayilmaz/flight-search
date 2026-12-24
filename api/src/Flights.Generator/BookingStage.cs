namespace Flights.Generator;

// The closer the departure, the higher the price and the more seats are sold.
public record BookingStage(int MinDaysLeft, decimal PriceFactor, decimal SoldShare)
{
    private static readonly BookingStage[] Stages =
    [
        new(60, 1.00m, 0.30m),
        new(30, 1.10m, 0.50m),
        new(14, 1.25m, 0.70m),
        new(7, 1.45m, 0.85m),
        new(3, 1.70m, 0.95m),
        new(0, 1.90m, 1.00m),
    ];

    public static BookingStage For(int daysLeft) => Stages.First(stage => daysLeft >= stage.MinDaysLeft);
}
