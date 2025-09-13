
import TicketTypeRequest from "../src/pairtest/lib/TicketTypeRequest.js";
import InvalidPurchaseException from "../src/pairtest/lib/InvalidPurchaseException.js";
import TicketPaymentService from "../src/thirdparty/paymentgateway/TicketPaymentService.js";
import SeatReservationService from "../src/thirdparty/seatbooking/SeatReservationService.js";

// Mock the third-party services
jest.mock("../src/thirdparty/paymentgateway/TicketPaymentService.js");
jest.mock("../src/thirdparty/seatbooking/SeatReservationService.js");

describe("TicketService", () => {
    let TicketService; // to hold class instance
    let ticketPaymentService;
    let seatReservationService;
    let ticketService;
    const VALID_ACCOUNT_ID = 13;

    beforeEach(async () => {
        // Dynamically import the class.
        const ticketServiceModule = await import('../src/pairtest/TicketService.js');
        TicketService = ticketServiceModule.default; // Assign class to capitalized variable
        
        // Clearing all instances and calls to constructor and all methods.
        TicketPaymentService.mockClear();
        SeatReservationService.mockClear();

        // Create new instance for each test.
        ticketPaymentService = new TicketPaymentService();
        seatReservationService = new SeatReservationService();
        // Correctly instantiate the class
        ticketService = new TicketService(
            ticketPaymentService,
            seatReservationService
        );
    });

    describe("Valid Purchase Scenarios", () => {
        it("should process a valid purchase for adult tickets correctly", () => {
            const adultRequest = new TicketTypeRequest("ADULT", 2);
            ticketService.purchaseTickets(VALID_ACCOUNT_ID, adultRequest);

            // Verify payment: 2 Adults * £25 = £50
            expect(ticketPaymentService.makePayment).toHaveBeenCalledWith(
                VALID_ACCOUNT_ID,
                50
            );
            // Verify seat reservation: 2 seats for 2 adults
            expect(seatReservationService.reserveSeat).toHaveBeenCalledWith(
                VALID_ACCOUNT_ID,
                2
            );
        });

        it("should process a valid purchase for adult, child, and infant tickets", () => {
            const adultRequest = new TicketTypeRequest("ADULT", 2);
            const childRequest = new TicketTypeRequest("CHILD", 3);
            const infantRequest = new TicketTypeRequest("INFANT", 1);

            ticketService.purchaseTickets(
                VALID_ACCOUNT_ID,
                adultRequest,
                childRequest,
                infantRequest
            );

            // Verify payment: (2 Adults * £25) + (3 Children * £15) = 50 + 45 = £95
            expect(ticketPaymentService.makePayment).toHaveBeenCalledWith(
                VALID_ACCOUNT_ID,
                95
            );
            // Verify seat reservation: 2 adults + 3 children = 5 seats (infants don't get a seat)
            expect(seatReservationService.reserveSeat).toHaveBeenCalledWith(
                VALID_ACCOUNT_ID,
                5
            );
        });

        it("should handle multiple requests for the same ticket type", () => {
            const adultRequest1 = new TicketTypeRequest("ADULT", 1);
            const adultRequest2 = new TicketTypeRequest("ADULT", 1);
            const childRequest = new TicketTypeRequest("CHILD", 2);

            ticketService.purchaseTickets(
                VALID_ACCOUNT_ID,
                adultRequest1,
                adultRequest2,
                childRequest
            );

            // Verify payment: (2 Adults * £25) + (2 Children * £15) = 50 + 30 = £80
            expect(ticketPaymentService.makePayment).toHaveBeenCalledWith(
                VALID_ACCOUNT_ID,
                80
            );
            // Verify seat reservation: 2 adults + 2 children = 4 seats
            expect(seatReservationService.reserveSeat).toHaveBeenCalledWith(
                VALID_ACCOUNT_ID,
                4
            );
        });
    });
    describe("Invalid Purchase Scenarios", () => {
        it("should throw InvalidPurchaseException for an invalid account ID", () => {
            const adultRequest = new TicketTypeRequest("ADULT", 1);
            expect(() => {
                ticketService.purchaseTickets(0, adultRequest);
            }).toThrow(InvalidPurchaseException);
            expect(() => {
                ticketService.purchaseTickets(-1, adultRequest);
            }).toThrow(InvalidPurchaseException);
        });

        it("should throw InvalidPurchaseException if total tickets exceed the maximum limit of 25", () => {
            const adultRequest = new TicketTypeRequest("ADULT", 20);
            const childRequest = new TicketTypeRequest("CHILD", 6);
            expect(() => {
                ticketService.purchaseTickets(
                    VALID_ACCOUNT_ID,
                    adultRequest,
                    childRequest
                );
            }).toThrow(InvalidPurchaseException);
        });

        it("should throw InvalidPurchaseException when purchasing child tickets without an adult ticket", () => {
            const childRequest = new TicketTypeRequest("CHILD", 1);
            expect(() => {
                ticketService.purchaseTickets(VALID_ACCOUNT_ID, childRequest);
            }).toThrow(
                "Child or Infant tickets cannot be purchased without an Adult ticket."
            );
        });

        it("should throw InvalidPurchaseException when purchasing infant tickets without an adult ticket", () => {
            const infantRequest = new TicketTypeRequest("INFANT", 1);
            expect(() => {
                ticketService.purchaseTickets(VALID_ACCOUNT_ID, infantRequest);
            }).toThrow(
                "Child or Infant tickets cannot be purchased without an Adult ticket."
            );
        });

        it("should throw InvalidPurchaseException if the number of infants exceeds the number of adults", () => {
            const adultRequest = new TicketTypeRequest("ADULT", 1);
            const infantRequest = new TicketTypeRequest("INFANT", 2);
            expect(() => {
                ticketService.purchaseTickets(
                    VALID_ACCOUNT_ID,
                    adultRequest,
                    infantRequest
                );
            }).toThrow("Number of infants cannot exceed the number of adults.");
        });

        it("should throw InvalidPurchaseException when purchasing zero tickets", () => {
            const adultRequest = new TicketTypeRequest("ADULT", 0);
            const childRequest = new TicketTypeRequest("CHILD", 0);
            expect(() => {
                ticketService.purchaseTickets(
                    VALID_ACCOUNT_ID,
                    adultRequest,
                    childRequest
                );
            }).toThrow("Cannot purchase zero tickets.");
        });
    });
});
