import TicketTypeRequest from "./lib/TicketTypeRequest.js";
import InvalidPurchaseException from "./lib/InvalidPurchaseException.js";

import TicketPaymentService from "../thirdparty/paymentgateway/TicketPaymentService.js";
import SeatReservationService from "../thirdparty/seatbooking/SeatReservationService.js";

export default class TicketService {
    /**
     * @type {TicketPaymentService}
     */
    #ticketPaymentService;

    /**
     * @type {SeatReservationService}
     */
    #seatReservationService;

    static #TICKET_PRICES = {
        ADULT: 25,
        CHILD: 15,
        INFANT: 0,
    };

    static #MAX_TICKETS_ALLOWED = 25;

    constructor(ticketPaymentService, seatReservationService) {
        this.#ticketPaymentService = ticketPaymentService;
        this.#seatReservationService = seatReservationService;
    }

    /**
     *
     * @param {number} accountId - The id of user making the purchase.
     * @param  {TicketTypeRequest[]} ticketTypeRequests - An array of object with type and no of tickets.
     *
     * @throws {InvalidPurchaseException} - If the purchase request is invalid.
     */
    purchaseTickets(accountId, ...ticketTypeRequests) {
        // Rule: Validate account ID
        if (accountId <= 0) {
            throw new InvalidPurchaseException(
                "Account ID must be a positive integer."
            );
        }

        // Rule: Ensure there is atleast one request.
        if (!ticketTypeRequests || ticketTypeRequests.length === 0) {
            throw new InvalidPurchaseException(
                "At least one ticket type must be requested."
            );
        }

        const ticketCounts = this.#aggregateTicketCounts(ticketTypeRequests);

        this.#validatePurchaseRequest(ticketCounts);

        const totalPayment = this.#calculateTotalPayment(ticketCounts);
        const totalSeatsToReserve = this.#calculateTotalSeats(ticketCounts);

        // Make the external service calls
        this.#ticketPaymentService.makePayment(accountId, totalPayment);
        this.#seatReservationService.reserveSeat(
            accountId,
            totalSeatsToReserve
        );
    }

    #aggregateTicketCounts(ticketTypeRequests) {
        const counts = { ADULT: 0, CHILD: 0, INFANT: 0 };
        for (const request of ticketTypeRequests) {
            if (!(request instanceof TicketTypeRequest)) {
                throw new InvalidPurchaseException(
                    "Invalid ticket type request provided."
                );
            }

            const type = request.getTicketType();
            const count = request.getNoOfTickets();

            if (count < 0) {
                throw new InvalidPurchaseException(
                    "Number of tickets cannot be negative."
                );
            }

            if (counts[type] !== undefined) {
                counts[type] += count;
            }
        }

        return counts;
    }

    #validatePurchaseRequest(ticketCounts) {
        const { ADULT, CHILD, INFANT } = ticketCounts;
        const totalTickets = ADULT + CHILD + INFANT;

        if (totalTickets === 0) {
            throw new InvalidPurchaseException("Cannot purchase zero tickets.");
        }

        // Rule: Max 25 tickets per transaction request
        if (totalTickets > TicketService.#MAX_TICKETS_ALLOWED) {
            throw new InvalidPurchaseException(
                `Only max of ${
                    TicketService.#MAX_TICKETS_ALLOWED
                } tickets can be purchased at a time.`
            );
        }

        // Rule: Child and Infant tickets need an Adult ticket
        if (ADULT === 0 && (CHILD > 0 || INFANT > 0)) {
            throw new InvalidPurchaseException(
                "Child or Infant tickets cannot be purchased without an Adult ticket."
            );
        }

        // Assumpation: Number of infants cannot exceed the number of adults
        if (INFANT > ADULT) {
            throw new InvalidPurchaseException(
                "Number of infants cannot exceed the number of adults."
            );
        }
    }

    #calculateTotalPayment(ticketCounts) {
        const adultCost =
            ticketCounts.ADULT * TicketService.#TICKET_PRICES.ADULT;
        const childCost =
            ticketCounts.CHILD * TicketService.#TICKET_PRICES.CHILD;
        return adultCost + childCost;
    }

    #calculateTotalSeats(ticketCounts) {
        // Rule: Infants are not allowed a seat
        return ticketCounts.ADULT + ticketCounts.CHILD;
    }
}
