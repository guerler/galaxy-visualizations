// src/main.jsx
import React, { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Provider, useDispatch, useSelector } from "react-redux";
import { ThemeProvider } from "styled-components";
import { WebMercatorViewport } from "@deck.gl/core";
import storeFactory from "./store";
import { injectComponents, MapControlFactory } from "@kepler.gl/components";
import { addDataToMap, wrapTo } from "@kepler.gl/actions";
import {
    AiAssistantControlFactory,
    AiAssistantPanel,
    setMapBoundary,
    setScreenCaptured,
    setStartScreenCapture,
} from "@kepler.gl/ai-assistant";
import { theme } from "@kepler.gl/styles";
import { findPointFieldPairs } from "@kepler.gl/table";
import { ScreenshotWrapper } from "@openassistant/ui";
import "@openassistant/ui/dist/index.css";
import loadDataset from "./load";
import { buildKeplerConfig, parseInputs } from "./config";

// Get target DOM element
const appElement = document.querySelector("#app");

// Attach mock data for development
async function attachDevelopmentData() {
    const { parseXML } = await import("galaxy-charts-xml-parser");
    const dataIncoming = {
        root: "/",
        visualization_config: {
            dataset_id: process.env.dataset_id,
            dataset_url: process.env.dataset_id ? undefined : "test-data/test.geojson",
        },
        visualization_plugin: await parseXML("kepler.xml"),
    };
    appElement.setAttribute("data-incoming", JSON.stringify(dataIncoming));
}

// Prevent overflow
document.body.style.margin = "0";
appElement.style.overflow = "hidden";

// Width of the AI assistant panel beside the map
const AI_ASSISTANT_WIDTH = 360;

// Adds the AI assistant button to Kepler's map controls
AiMapControlFactory.deps = [AiAssistantControlFactory, ...MapControlFactory.deps];
function AiMapControlFactory(AiAssistantControl, ...deps) {
    const MapControl = MapControlFactory(...deps);
    const actionComponents = [...(MapControl.defaultActionComponents ?? []), AiAssistantControl];
    return function AiMapControl(props) {
        return <MapControl {...props} actionComponents={actionComponents} />;
    };
}

const KeplerGl = injectComponents([[MapControlFactory, AiMapControlFactory]]);

// Map with the AI assistant panel beside it while the assistant is open
function KeplerView({ width, height }) {
    const dispatch = useDispatch();
    const aiAssistant = useSelector((state) => state.demo.aiAssistant);
    const aiAssistantOpen = useSelector((state) => state.demo.keplerGl.map?.uiState.mapControls.aiAssistant?.active);
    const mapWidth = aiAssistantOpen ? width - AI_ASSISTANT_WIDTH : width;

    const onViewStateChange = useCallback(
        (viewState) => {
            const viewport = new WebMercatorViewport(viewState);
            dispatch(setMapBoundary(viewport.unproject([0, 0]), viewport.unproject([viewport.width, viewport.height])));
        },
        [dispatch],
    );

    return (
        <ScreenshotWrapper
            startScreenCapture={aiAssistant.screenshotToAsk.startScreenCapture}
            setScreenCaptured={(screenshot) => dispatch(setScreenCaptured(screenshot))}
            setStartScreenCapture={(flag) => dispatch(setStartScreenCapture(flag))}>
            <div style={{ display: "flex", width: `${width}px`, height: `${height}px`, overflow: "hidden" }}>
                <KeplerGl
                    id="map"
                    getState={(state) => state.demo.keplerGl}
                    mapboxApiAccessToken={null}
                    width={mapWidth}
                    height={height}
                    onViewStateChange={onViewStateChange}
                />
                {aiAssistantOpen && (
                    <ThemeProvider theme={theme}>
                        <div style={{ width: `${AI_ASSISTANT_WIDTH}px`, height: `${height}px` }}>
                            <AiAssistantPanel />
                        </div>
                    </ThemeProvider>
                )}
            </div>
        </ScreenshotWrapper>
    );
}

// Responsive wrapper component
function KeplerApp({ store, payload }) {
    const [size, setSize] = useState({
        width: window.innerWidth,
        height: window.innerHeight,
    });

    useEffect(() => {
        const handleResize = () => {
            setSize({
                width: window.innerWidth,
                height: window.innerHeight,
            });
        };

        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    useEffect(() => {
        store.dispatch(wrapTo("map", addDataToMap(payload)));
    }, [store, payload]);

    return (
        <Provider store={store}>
            <KeplerView width={size.width} height={size.height} />
        </Provider>
    );
}

// Main async render logic
async function render() {
    try {
        if (import.meta.env.DEV) {
            await attachDevelopmentData();
        }
        const incoming = JSON.parse(appElement?.getAttribute("data-incoming") || "{}");
        const visualizationConfig = incoming.visualization_config;
        const datasetUrl = visualizationConfig.dataset_url;
        const url = datasetUrl || `${incoming.root}api/datasets/${visualizationConfig.dataset_id}/display`;
        const dataset = await loadDataset(url);
        const { settings, tracks } = parseInputs(incoming.visualization_plugin || {}, visualizationConfig);
        const fields = dataset.data.fields;
        const config = buildKeplerConfig({
            dataId: dataset.info.id,
            fields,
            pairs: findPointFieldPairs(fields),
            settings,
            tracks,
        });
        const payload = {
            datasets: [dataset],
            config,
            options: {
                autoCreateLayers: config.config.visState.layers.length === 0,
                centerMap: config.config.mapState?.latitude === undefined,
                readOnly: incoming.visualization_embedded === true || settings.read_only === true,
            },
        };
        const rootElement = createRoot(appElement);
        rootElement.render(<KeplerApp store={storeFactory()} payload={payload} />);
    } catch (err) {
        console.error(err);
        appElement.innerHTML = `<div><h3>Failed loading dataset!</h3><p>${err.message}</p></div>`;
    }
}

render();
