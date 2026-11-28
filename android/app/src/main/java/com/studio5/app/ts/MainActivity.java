package com.studio5.app.ts;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(Studio5SpikePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
