import re


class NLPChatbot:
    """Local guidance for common questions when generative chat isn't configured."""

    intents = (
        (r"insurance|policy|claim", "Open Documents, choose your car and upload the policy under Insurance. Check the expiry and choose Remind me to set an alert."),
        (r"rc|registration|rto", "Store your RC in Documents. To find an office, open Locator, choose RTO office and enter your area."),
        (r"puc|pollution|emissions?", "Open Locator and search for a PUC Center. Save the new certificate in Documents under PUC."),
        (r"challans?|fines?|tickets?|payments?", "You can record completed and pending payments in Payments. Pay through your provider before marking a transaction completed."),
        (r"service|mechanic|repairs?|breakdown", "Open Locator, select Car Service Center and enter a PIN code or area."),
        (r"buy|recommend\w*|new car|budget", "Open AI match to compare cars by budget, fuel type, seating and driving needs."),
        (r"documents?|reminders?|renew\w*", "Choose a car in Documents. Use Edit date to correct an expiry or Remind me to schedule an alert."),
    )

    def process_message(self, message, history=None):
        for pattern, reply in self.intents:
            if re.search(rf"\b(?:{pattern})\b", message, re.IGNORECASE):
                return reply
        return "I can guide you through documents, renewals, payments, service locations and car recommendations. Which would you like to explore?"


chatbot_service = NLPChatbot()
