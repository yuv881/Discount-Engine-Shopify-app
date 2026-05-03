import { Layout, Card, Text, BlockStack, TextField, InlineGrid, ChoiceList, Divider, Box } from "@shopify/polaris";
import ProductPicker from "../ProductPicker.jsx";

export default function Bogo({ formState, setFormState }) {
    const updateConfig = (key, value) => {
        setFormState((prev) => ({
            ...prev,
            configuration: {
                ...prev.configuration,
                [key]: value
            }
        }));
    };

    return (
        <Layout.Section>
            <BlockStack gap="500">
                {/* General Information */}
                <Card>
                    <BlockStack gap="400">
                        <Text as="h2" variant="headingMd">
                            General
                        </Text>
                        <TextField
                            label="Title"
                            value={formState.title}
                            onChange={(value) => setFormState({ ...formState, title: value })}
                            helpText="Only used for internal reference."
                            autoComplete="off"
                            placeholder="e.g. Buy 2 Get 1 Free"
                        />
                    </BlockStack>
                </Card>

                {/* Customer Buys */}
                <Card>
                    <BlockStack gap="400">
                        <Text as="h2" variant="headingMd">
                            Customer Buys
                        </Text>

                        <ChoiceList
                            title="Minimum requirements"
                            choices={[
                                { label: "Minimum quantity of items", value: "quantity" },
                                { label: "Minimum purchase amount", value: "amount" },
                            ]}
                            selected={[formState.configuration.buyType || "quantity"]}
                            onChange={(value) => updateConfig("buyType", value[0])}
                        />

                        <InlineGrid columns={2} gap="400">
                            {formState.configuration.buyType === "amount" ? (
                                <TextField
                                    label="Minimum purchase amount"
                                    type="number"
                                    prefix="$"
                                    value={formState.configuration.buyAmount}
                                    onChange={(value) => updateConfig("buyAmount", value)}
                                    autoComplete="off"
                                />
                            ) : (
                                <TextField
                                    label="Quantity"
                                    type="number"
                                    value={formState.configuration.buyQuantity}
                                    onChange={(value) => updateConfig("buyQuantity", value)}
                                    autoComplete="off"
                                />
                            )}
                        </InlineGrid>

                        <Divider />

                        <Text as="h3" variant="headingSm">Any items from</Text>
                        <ProductPicker
                            selectedProducts={formState.configuration.buyProducts || []}
                            setSelectedProducts={(products) => updateConfig("buyProducts", products)}
                        />
                    </BlockStack>
                </Card>

                {/* Customer Gets */}
                <Card>
                    <BlockStack gap="400">
                        <Text as="h2" variant="headingMd">
                            Customer Gets
                        </Text>

                        <Text as="p" tone="subdued">Customers must add the items below to their carts.</Text>

                        <InlineGrid columns={2} gap="400">
                            <TextField
                                label="Quantity"
                                type="number"
                                value={formState.configuration.getQuantity}
                                onChange={(value) => updateConfig("getQuantity", value)}
                                autoComplete="off"
                            />
                            <ChoiceList
                                title="At a discounted value"
                                choices={[
                                    { label: "Percentage", value: "percentage" },
                                    { label: "Free", value: "free" },
                                ]}
                                selected={[formState.configuration.getDiscountType || "percentage"]}
                                onChange={(value) => updateConfig("getDiscountType", value[0])}
                            />
                        </InlineGrid>

                        {formState.configuration.getDiscountType !== "free" && (
                            <TextField
                                label="Discount value"
                                type="number"
                                prefix="%"
                                value={formState.configuration.getValue}
                                onChange={(value) => updateConfig("getValue", value)}
                                autoComplete="off"
                            />
                        )}

                        <Divider />

                        <Text as="h3" variant="headingSm">Any items from</Text>
                        <ProductPicker
                            selectedProducts={formState.configuration.getProducts || []}
                            setSelectedProducts={(products) => updateConfig("getProducts", products)}
                        />
                    </BlockStack>
                </Card>

                {/* Usage Limits */}
                <Card>
                    <BlockStack gap="400">
                        <Text as="h2" variant="headingMd">
                            Maximum uses per order
                        </Text>
                        <TextField
                            label="Set the maximum number of times this offer can be applied per order."
                            type="number"
                            value={formState.configuration.maxUses}
                            onChange={(value) => updateConfig("maxUses", value)}
                            autoComplete="off"
                        />
                    </BlockStack>
                </Card>
            </BlockStack>
        </Layout.Section>
    );
}