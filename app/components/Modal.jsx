import { BlockStack, Button, Card, InlineStack, Text, Box, Icon, Modal } from "@shopify/polaris";
import { useNavigate, useNavigation } from "react-router";
import { useState, useCallback } from "react";
import All_Discounts from "../config/All_Discounts";

export default function DiscountModal() {
    const navigate = useNavigate();
    const navigation = useNavigation();
    const [active, setActive] = useState(false);
    const [loadingPath, setLoadingPath] = useState(null);

    const handleChange = useCallback(() => {
        setActive(!active);
        if (active) setLoadingPath(null); // Reset when closing
    }, [active]);

    const activator = (
        <Button variant="primary" onClick={handleChange}>
            Create Discount
        </Button>
    );

    return (
        <BlockStack gap="400">
            <Modal
                activator={activator}
                open={active}
                onClose={handleChange}
                title="Create Discount"
                size="large"
            >
                <Box padding="400">
                    <BlockStack gap="400">
                        <Text as="p" tone="subdued">
                            Select a discount type to start creating a new offer for your customers.
                        </Text>
                        <BlockStack gap="300">
                            {All_Discounts.map((discount, index) => (
                                <Box
                                    key={index}
                                    padding="400"
                                    background="bg-surface"
                                    borderRadius="200"
                                    borderWidth="025"
                                    borderColor="border"
                                    shadow="xs"
                                >
                                    <InlineStack align="space-between" blockAlign="center">
                                        <InlineStack gap="400" blockAlign="center">
                                            <Box
                                                padding="200"
                                                background="bg-surface-secondary"
                                                borderRadius="full"
                                                maxWidth="40px"
                                            >
                                                <Icon source={discount.icon} tone="base" />
                                            </Box>
                                            <BlockStack gap="050">
                                                <Text as="h3" variant="headingSm">
                                                    {discount.title}
                                                </Text>
                                                <Text as="p" variant="bodySm" tone="subdued">
                                                    {discount.description}
                                                </Text>
                                            </BlockStack>
                                        </InlineStack>
                                        <Button
                                            variant="primary"
                                            loading={navigation.state === "loading" && loadingPath === discount.path}
                                            onClick={() => {
                                                setLoadingPath(discount.path);
                                                navigate(`/app/discount/new?type=${discount.path}`);
                                            }}
                                        >
                                            Create
                                        </Button>
                                    </InlineStack>
                                </Box>
                            ))}
                        </BlockStack>
                    </BlockStack>
                </Box>
            </Modal>
        </BlockStack>
    );
}