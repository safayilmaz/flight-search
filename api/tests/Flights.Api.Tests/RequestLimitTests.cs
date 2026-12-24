using System.Globalization;
using System.Net;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace Flights.Api.Tests;

// The tests share one API, so each test uses its own addresses.
public class RequestLimitTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
{
    [Fact]
    public async Task Stops_an_address_after_60_requests()
    {
        for (var i = 0; i < 60; i++)
        {
            Assert.Equal(StatusCodes.Status200OK, (await SendAsync("192.0.2.1")).StatusCode);
        }

        var response = await SendAsync("192.0.2.1");

        Assert.Equal(StatusCodes.Status429TooManyRequests, response.StatusCode);
        Assert.Equal("application/problem+json", response.ContentType);
        Assert.InRange(int.Parse(response.Headers.RetryAfter.ToString(), CultureInfo.InvariantCulture), 1, 60);
    }

    [Fact]
    public async Task Counts_every_address_on_its_own()
    {
        await UseAllRequestsAsync("192.0.2.2");

        Assert.Equal(StatusCodes.Status429TooManyRequests, (await SendAsync("192.0.2.2")).StatusCode);
        Assert.Equal(StatusCodes.Status200OK, (await SendAsync("192.0.2.3")).StatusCode);
    }

    [Fact]
    public async Task Does_not_trust_an_address_that_the_client_writes()
    {
        await UseAllRequestsAsync("192.0.2.4");

        var response = await SendAsync("192.0.2.4", ("X-Forwarded-For", "198.51.100.1"));

        Assert.Equal(StatusCodes.Status429TooManyRequests, response.StatusCode);
    }

    [Fact]
    public async Task Lets_the_web_app_read_the_answer()
    {
        await UseAllRequestsAsync("192.0.2.5");

        var response = await SendAsync("192.0.2.5", ("Origin", "http://localhost:3000"));

        Assert.Equal(StatusCodes.Status429TooManyRequests, response.StatusCode);
        Assert.Equal("http://localhost:3000", response.Headers.AccessControlAllowOrigin);
        Assert.Equal("Retry-After", response.Headers.AccessControlExposeHeaders);
    }

    private async Task UseAllRequestsAsync(string address)
    {
        for (var i = 0; i < RequestLimit.RequestsPerMinute; i++)
        {
            await SendAsync(address);
        }
    }

    private async Task<HttpResponse> SendAsync(string address, params (string Name, string Value)[] headers)
    {
        var context = await factory.Server.SendAsync(
            context =>
            {
                context.Connection.RemoteIpAddress = IPAddress.Parse(address);
                context.Request.Method = HttpMethods.Get;
                context.Request.Path = "/health";
                foreach (var (name, value) in headers)
                {
                    context.Request.Headers[name] = value;
                }
            },
            TestContext.Current.CancellationToken);
        return context.Response;
    }
}
